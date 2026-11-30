// Corrida semanal de la expansión de calcularya (.github/workflows/ediciones.yml). Mide la salud del
// sitio en Search Console, evalúa la calidad de cada candidato, decide con compuertas.ts y escribe
// src/motor/ediciones/estado.json sólo si algo cambió. Deja en --salida:
//   resumen.md, kairo.json (líneas para el tablero), datos.json (el candidato al que le faltan datos
//   propios y por qué) y cambio.txt ("promover <m>" | "revertir <m>" | "reanudar" | vacío).
// A mano: envkit run -p apex-manager --only GSC_SERVICE_ACCOUNT_JSON -- npx tsx scripts/ediciones/correr.ts --salida .ediciones [--seco]
import "../sin-server-only";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { FechaISO } from "../../src/motor/tipos";
import { cargarPaises, RAIZ } from "../paises_comun";
import { valorSerieConAtraso } from "../../src/motor/vigencia";
import { evaluar } from "./calidad";
import { decidir, type Candidato, type Estado, type Salud } from "./compuertas";
import { consulta, impresionesPorDia, indexada, tokenGoogle } from "./gsc";

const ARCHIVO = path.join(RAIZ, "src/motor/ediciones/estado.json");
const ORIGEN = "https://calcularya.com";
const DIA = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i === -1 ? undefined : process.argv[i + 1];
};

async function medirSalud(token: string, estado: Estado): Promise<Salud> {
  // Search Console carga con 2-3 días de atraso: las dos semanas terminan hace 3 días.
  const hasta = new Date(Date.now() - 3 * DIA);
  const dias = await impresionesPorDia(token, iso(new Date(hasta.getTime() - 13 * DIA)), iso(hasta));
  const valores = [...dias].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v);
  const suma = (l: number[]) => l.reduce((a, b) => a + b, 0);
  const impresiones7d = suma(valores.slice(-7));
  const impresiones7dPrevios = suma(valores.slice(-14, -7));

  // Muestra: la portada de cada edición indexable y su página con más clics en los últimos 90 días.
  const top = new Map<string, string>();
  const filas = await consulta(token, { startDate: iso(new Date(Date.now() - 93 * DIA)), endDate: iso(hasta), dimensions: ["page"] });
  for (const f of filas.sort((a, b) => b.clicks - a.clicks)) {
    const seg = new URL(f.keys[0]).pathname.split("/").filter(Boolean);
    if (seg.length === 2 && estado.indexables[seg[0]] && !top.has(seg[0])) top.set(seg[0], f.keys[0]);
  }
  const urls = [`${ORIGEN}/`, ...Object.keys(estado.indexables).flatMap((m) => [`${ORIGEN}/${m}`, ...(top.has(m) ? [top.get(m)!] : [])])];
  let indexadas = 0;
  let inspeccionadas = 0;
  for (const u of urls) {
    const r = await indexada(token, u);
    if (r === null) continue;
    inspeccionadas++;
    if (r) indexadas++;
  }
  return { indexadas, inspeccionadas, impresiones7d, impresiones7dPrevios };
}

async function main() {
  const salida = path.resolve(arg("--salida") ?? ".ediciones");
  const seco = process.argv.includes("--seco");
  mkdirSync(salida, { recursive: true });
  const crudo = process.env.GSC_SERVICE_ACCOUNT_JSON;
  if (!crudo) throw new Error("falta GSC_SERVICE_ACCOUNT_JSON");
  const estado = JSON.parse(readFileSync(ARCHIVO, "utf8")) as Estado;
  const hoy = iso(new Date()) as FechaISO;
  const token = await tokenGoogle(crudo);

  const salud = await medirSalud(token, estado);
  const paises = (await cargarPaises()).flatMap((c) => (c.pais ? [c.pais] : []));
  const candidatos: Candidato[] = paises
    .filter((p) => p.mercado.estado === "publicado" && !["global", "zz"].includes(p.mercado.codigo))
    .map((p) => ({
      mercado: p.mercado.codigo,
      demanda: estado.demanda[p.mercado.codigo] ?? 0,
      idiomaEs: p.mercado.idioma === "es",
      calidad: estado.indexables[p.mercado.codigo] ? { ok: true as const } : evaluar(p, paises, hoy),
    }));

  const d = decidir(estado, salud, candidatos, hoy);
  const pct = salud.inspeccionadas ? Math.round((salud.indexadas / salud.inspeccionadas) * 100) : 0;
  const lineaSalud = `${salud.indexadas}/${salud.inspeccionadas} URLs de muestra indexadas (${pct} %), ${salud.impresiones7d} impresiones en 7 días (antes ${salud.impresiones7dPrevios})`;
  console.log(`Salud: ${lineaSalud}`);
  console.log(`Decisión: ${d.accion}${d.mercado ? ` ${d.mercado}` : ""} · ${d.motivo}`);

  const kairo: { clave: string; tipo: string; titulo: string; detalle: string; hecho: boolean }[] = [];
  let cambio = "";
  if (d.accion === "promover" && d.mercado) {
    estado.indexables[d.mercado] = { desde: hoy, origen: "expansion" };
    estado.ultimaSuma = { mercado: d.mercado, fecha: hoy, salud };
    estado.intervaloDias = d.intervaloDias;
    estado.historial.push({ fecha: hoy, accion: "promover", mercado: d.mercado, motivo: d.motivo });
    cambio = `promover ${d.mercado}`;
    kairo.push({ clave: `calcular:calcularya:edicion-${d.mercado}`, tipo: "pendiente", hecho: true, titulo: `calcularya sumó ${d.mercado} al índice de Google (${Object.keys(estado.indexables).length} ediciones)`, detalle: `${d.motivo}. Salud al sumar: ${lineaSalud}. La próxima suma se mide en ${d.intervaloDias} días.` });
  } else if (d.accion === "revertir" && d.mercado) {
    delete estado.indexables[d.mercado];
    estado.pausa = { desde: hoy, motivo: d.motivo };
    estado.intervaloDias = d.intervaloDias;
    estado.historial.push({ fecha: hoy, accion: "revertir", mercado: d.mercado, motivo: d.motivo });
    cambio = `revertir ${d.mercado}`;
    kairo.push({ clave: "calcular:calcularya:expansion-pausada", tipo: "alerta", hecho: false, titulo: `calcularya: frené la expansión y saqué ${d.mercado} del índice`, detalle: `${d.motivo}. Salud ahora: ${lineaSalud}. Se reanuda sola con dos semanas de sitio sano.` });
  } else if (d.accion === "reanudar") {
    estado.pausa = null;
    estado.historial.push({ fecha: hoy, accion: "reanudar", motivo: d.motivo });
    cambio = "reanudar";
    kairo.push({ clave: "calcular:calcularya:expansion-pausada", tipo: "alerta", hecho: true, titulo: "calcularya: la expansión de ediciones se reanudó", detalle: `${d.motivo}. ${lineaSalud}.` });
  }
  // Fuentes atrasadas: la página sigue con el último dato (FACTOR_ATRASO) y acá queda a la vista.
  const atrasadas = paises
    .filter((p) => p.mercado.estado === "publicado")
    .flatMap((p) => p.series.filter((s) => valorSerieConAtraso(s, hoy)?.atrasado).map((s) => `${s.id} (último dato ${s.puntos[s.puntos.length - 1]?.[0]})`));
  kairo.push(
    atrasadas.length
      ? { clave: "calcular:datos-paises:series-atrasadas", tipo: "pendiente", hecho: false, titulo: `calcularya: ${atrasadas.length} series con la fuente atrasada (se muestra el último dato)`, detalle: `${atrasadas.slice(0, 40).join(", ")}${atrasadas.length > 40 ? "…" : ""}. Las páginas siguen con el último dato y su fecha; si pasan el doble de su antigüedad salen solas. Revisar el detector de cada una.` }
      : { clave: "calcular:datos-paises:series-atrasadas", tipo: "pendiente", hecho: true, titulo: "calcularya: ninguna serie con la fuente atrasada", detalle: "Todas las series de los países publicados están al día." },
  );
  if (cambio && !seco) {
    estado.actualizadoEl = hoy;
    writeFileSync(ARCHIVO, `${JSON.stringify(estado, null, 2)}\n`);
  }

  // El primero de la cola que no puede entrar por falta de datos propios: lo trabaja el agente.
  const orden = candidatos.filter((c) => !estado.indexables[c.mercado]).sort((a, b) => b.demanda * (b.idiomaEs ? 1.5 : 1) - a.demanda * (a.idiomaEs ? 1.5 : 1));
  const posicion = orden.findIndex((c) => !c.calidad.ok);
  const falta = posicion >= 0 && posicion < 5 ? orden[posicion] : null;
  // Antes que la expansión, lo que ya está publicado: una serie atrasada puede ser una fuente que no
  // publicó o un detector que dejó de leerla (el sitio cambió de formato). El agente lo revisa y, si
  // es el detector, lo arregla con un test. Primero las ediciones indexables, después por demanda.
  const peso = (m: string) => (estado.indexables[m] ? 1e9 : 0) + (estado.demanda[m] ?? 0);
  const rota = paises
    .filter((p) => p.mercado.estado === "publicado" && p.detectores.some((d) => d.carril === "serie"))
    .flatMap((p) => p.series.filter((s) => valorSerieConAtraso(s, hoy)?.atrasado && p.detectores.some((d) => d.carril === "serie" && d.serie === s.id)).map((s) => ({ m: p.mercado.codigo, s })))
    .sort((a, b) => peso(b.m) - peso(a.m))[0];
  const tarea = rota
    ? { mercado: rota.m, motivo: `detector: la serie ${rota.s.id} está atrasada (último dato ${rota.s.puntos.at(-1)?.[0]}). Fijate si la fuente ya publicó el dato nuevo y el detector dejó de leerlo; si cambió el formato, arreglá el parser con un test que tenga el HTML o el archivo nuevo. Si la fuente no publicó, no toques nada.` }
    : falta && !falta.calidad.ok
      ? { mercado: falta.mercado, motivo: falta.calidad.motivo }
      : {};
  writeFileSync(path.join(salida, "datos.json"), JSON.stringify(tarea));
  writeFileSync(path.join(salida, "kairo.json"), JSON.stringify(kairo));
  writeFileSync(path.join(salida, "cambio.txt"), cambio);
  const md = [
    `## ediciones de calcularya · ${hoy}`,
    "",
    `**${d.accion}**${d.mercado ? ` ${d.mercado}` : ""}: ${d.motivo}`,
    "",
    `Salud: ${lineaSalud}. Indexables: ${Object.keys(estado.indexables).sort().join(" ")}. Intervalo: ${estado.intervaloDias} días.`,
    "",
    `Cola: ${orden.slice(0, 8).map((c) => `${c.mercado}${c.calidad.ok ? "" : " (sin datos propios)"}`).join(", ")}`,
    ...(d.necesitanDatos.length ? ["", `Sin datos propios: ${d.necesitanDatos.join(" ")}`] : []),
  ].join("\n");
  writeFileSync(path.join(salida, "resumen.md"), `${md}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`, { flag: "a" });
  console.log(`\n${md}`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
