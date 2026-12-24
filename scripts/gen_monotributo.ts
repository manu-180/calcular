/**
 * Escala del monotributo desde la tabla oficial de ARCA → src/data/monotributo-escala.ts.
 * Uso: npx -y tsx scripts/gen_monotributo.ts [--escribir] [--html=archivo]
 *
 * ARCA cambia la tabla a mediados de enero y de julio, y la nueva rige el 1 de febrero y el 1 de agosto.
 * El script la carga como ESCALA_PROXIMA el día que aparece y la pasa a ESCALA_VIGENTE la víspera.
 *
 * POR QUÉ SE PUEDE PUBLICAR SIN QUE NADIE LA MIRE: todos los importes se mueven con el mismo
 * coeficiente, que es el IPC del semestre calendario (Ley 24.977, Anexo, art. 52). Se verifica que cada
 * total sea la suma de sus partes, que los 77 importes se hayan movido igual y que ese coeficiente sea
 * el del INDEC. Si algo no da, no escribe: cambió la ley o cambió la página, y eso lo mira una persona.
 *
 * Salidas: 0 = al día o escrito · 2 = revisar a mano · 3 = ARCA no responde.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Categoria, EscalaMonotributo } from "../src/data/monotributo";
import { ESCALA_ANTERIOR, ESCALA_PROXIMA, ESCALA_VIGENTE } from "../src/data/monotributo-escala";
import { hoyAR } from "../src/lib/hoy";
import { semestreDe, type Semestre } from "../src/lib/monotributo-aumento";

const FUENTES = [
  "https://www.afip.gob.ar/monotributo/categorias.asp",
  "https://www.arca.gob.ar/monotributo/categorias.asp",
];
const SALIDA = resolve(import.meta.dirname, "..", "src", "data", "monotributo-escala.ts");
const LETRAS = "ABCDEFGHIJK";
export const IMPORTES = [
  "ingresosBrutosMax", "alquileresMax", "precioUnitarioMax",
  "impuestoServicios", "impuestoVenta", "sipa", "obraSocial",
] as const;

export type Leida = { desde: string; categorias: Categoria[] };
export type Escalas = { anterior: EscalaMonotributo; vigente: EscalaMonotributo; proxima: EscalaMonotributo | null };

const texto = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim();

function importe(celda: string): number {
  const m = celda.match(/\$\s*([\d.]+(?:,\d{1,2})?)/);
  if (!m) throw new Error(`esperaba un importe y encontré «${celda.slice(0, 40)}»`);
  return Number(m[1].replace(/\./g, "").replace(",", "."));
}

function entero(celda: string): number {
  const m = celda.match(/\d[\d.]*/);
  if (!m) throw new Error(`esperaba un número y encontré «${celda.slice(0, 40)}»`);
  return Number(m[0].replace(/\./g, ""));
}

function leerFila(html: string): Categoria | null {
  const celdas = [...html.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((m) => texto(m[1]));
  if (!/^[A-K]$/.test(celdas[0] ?? "")) return null;
  if (celdas.length !== 12) throw new Error(`la categoría ${celdas[0]} tiene ${celdas.length} columnas y esperaba 12`);
  const [cat, ingresos, superficie, energia, alquileres, precio, impServicios, impVenta, sipa, obraSocial, totServicios, totVenta] = celdas;
  return {
    cat,
    ingresosBrutosMax: importe(ingresos),
    superficieM2: entero(superficie),
    energiaKw: entero(energia),
    alquileresMax: importe(alquileres),
    precioUnitarioMax: importe(precio),
    impuestoServicios: importe(impServicios),
    impuestoVenta: importe(impVenta),
    sipa: importe(sipa),
    obraSocial: importe(obraSocial),
    totalServicios: importe(totServicios),
    totalVenta: importe(totVenta),
  };
}

/** Los comentarios se sacan antes de leer: ARCA deja ahí columnas viejas y fechas de tablas anteriores. */
export function leerTablas(crudo: string): Leida[] {
  const html = crudo.replace(/<!--[\s\S]*?-->/g, "");
  const leidas: Leida[] = [];
  let fin = 0;
  for (const t of html.matchAll(/<table\b[\s\S]*?<\/table>/gi)) {
    const categorias = [...t[0].matchAll(/<tr\b[\s\S]*?<\/tr>/gi)]
      .map((r) => leerFila(r[0]))
      .filter((c): c is Categoria => c !== null);
    const titulo = texto(html.slice(fin, t.index));
    fin = t.index + t[0].length;
    if (categorias.length === 0) continue;
    const fecha = [...titulo.matchAll(/desde\s+el\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/gi)].at(-1);
    if (!fecha) throw new Error("la tabla no dice desde cuándo rige");
    leidas.push({ desde: `${fecha[3]}-${fecha[2].padStart(2, "0")}-${fecha[1].padStart(2, "0")}`, categorias });
  }
  return leidas;
}

const pct = (coeficiente: number) => `${((coeficiente - 1) * 100).toFixed(3)} %`;

/** Todo lo que impide publicar `nueva` como actualización de `base`. Vacío = se puede. */
export function problemasDe(nueva: readonly Categoria[], base: readonly Categoria[], s: Semestre): string[] {
  if (nueva.map((c) => c.cat).join("") !== LETRAS) {
    return [`las categorías son ${nueva.map((c) => c.cat).join("")} y esperaba ${LETRAS}`];
  }
  const p: string[] = [];
  const coeficiente = nueva[nueva.length - 1].ingresosBrutosMax / base[base.length - 1].ingresosBrutosMax;
  nueva.forEach((c, i) => {
    const fijo = c.sipa + c.obraSocial;
    if (Math.abs(c.totalServicios - (c.impuestoServicios + fijo)) > 0.011) p.push(`${c.cat}: el total de servicios no es la suma de sus partes`);
    if (Math.abs(c.totalVenta - (c.impuestoVenta + fijo)) > 0.011) p.push(`${c.cat}: el total de venta no es la suma de sus partes`);
    if (i > 0 && c.ingresosBrutosMax <= nueva[i - 1].ingresosBrutosMax) p.push(`${c.cat}: el tope no es mayor que el de la anterior`);
    if (c.superficieM2 !== base[i].superficieM2 || c.energiaKw !== base[i].energiaKw) p.push(`${c.cat}: cambió la superficie o la energía`);
    for (const k of IMPORTES) {
      if (Math.abs(c[k] - base[i][k] * coeficiente) > 0.03) p.push(`${c.cat}: ${k} no se movió con el mismo coeficiente que el resto`);
    }
  });
  if (s.publicados === 6) {
    if (Math.abs(coeficiente / s.coeficiente - 1) > 0.0005) p.push(`ARCA subió ${pct(coeficiente)} y el IPC del semestre da ${pct(s.coeficiente)}`);
  } else if (coeficiente < s.piso * 0.9995 || coeficiente > s.techo * 1.02) {
    p.push(`ARCA subió ${pct(coeficiente)}, afuera de lo que permite el IPC publicado (${pct(s.piso)} a ${pct(s.techo)})`);
  }
  return p;
}

const iguales = (a: readonly Categoria[], b: readonly Categoria[]) => JSON.stringify(a) === JSON.stringify(b);
const maniana = (iso: string) => new Date(Date.parse(`${iso}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

export type Decision =
  | { tipo: "al-dia" }
  /** ARCA tiene la misma tabla: sólo se renueva la fecha de consulta que muestra el sitio. */
  | { tipo: "verificada"; escalas: Escalas }
  | { tipo: "escribir"; escalas: Escalas; que: string }
  | { tipo: "revisar"; problemas: string[] };

export function decidir(leidas: readonly Leida[], hoy: string, actual: Escalas, semestre: (desde: string) => Semestre = semestreDe): Decision {
  let { anterior, vigente, proxima } = actual;
  const hechos: string[] = [];
  for (const l of [...leidas].sort((a, b) => a.desde.localeCompare(b.desde))) {
    if (!/^\d{4}-(02|08)-01$/.test(l.desde)) return { tipo: "revisar", problemas: [`la tabla dice que rige desde el ${l.desde} y siempre es 1 de febrero o 1 de agosto`] };
    if (l.desde < vigente.desde) continue;
    if (l.desde === vigente.desde) {
      if (!iguales(l.categorias, vigente.categorias)) return { tipo: "revisar", problemas: ["ARCA cambió importes de la tabla que ya rige"] };
      vigente = { ...vigente, consultadoEl: hoy };
      continue;
    }
    if (proxima?.desde === l.desde && iguales(l.categorias, proxima.categorias)) {
      proxima = { ...proxima, consultadoEl: hoy };
      continue;
    }
    const problemas = problemasDe(l.categorias, vigente.categorias, semestre(l.desde));
    if (problemas.length) return { tipo: "revisar", problemas };
    proxima = { desde: l.desde, consultadoEl: hoy, categorias: l.categorias };
    hechos.push(`ARCA publicó la tabla que rige desde el ${l.desde}`);
  }
  // La víspera y no el mismo día: así el deploy de esa noche ya sale con la tabla del mes que empieza.
  if (proxima && proxima.desde <= maniana(hoy)) {
    anterior = vigente;
    vigente = proxima;
    proxima = null;
    hechos.push(`la tabla del ${vigente.desde} pasa a ser la vigente`);
  }
  const escalas = { anterior, vigente, proxima };
  if (hechos.length) return { tipo: "escribir", escalas, que: hechos.join("; ") };
  const consultas = (e: Escalas) => `${e.vigente.consultadoEl} ${e.proxima?.consultadoEl}`;
  return consultas(escalas) === consultas(actual) ? { tipo: "al-dia" } : { tipo: "verificada", escalas };
}

const linea = (c: Categoria) =>
  `    { ${Object.entries(c).map(([k, v]) => `${k}: ${typeof v === "string" ? JSON.stringify(v) : v}`).join(", ")} },`;

function bloque(nombre: string, tipo: string, e: EscalaMonotributo | null): string {
  if (!e) return `export const ${nombre}: ${tipo} = null;\n`;
  return `export const ${nombre}: ${tipo} = {
  desde: "${e.desde}",
  consultadoEl: "${e.consultadoEl}",
  categorias: [
${e.categorias.map(linea).join("\n")}
  ],
};
`;
}

export function renderizar(e: Escalas): string {
  return `// GENERADO por scripts/gen_monotributo.ts con la tabla de ARCA. No editar a mano.
//   ${FUENTES[0]}
// ESCALA_PROXIMA es la que ARCA ya publicó y todavía no rige (null si no hay ninguna).
import type { EscalaMonotributo } from "@/data/monotributo";

${bloque("ESCALA_ANTERIOR", "EscalaMonotributo", e.anterior)}
${bloque("ESCALA_VIGENTE", "EscalaMonotributo", e.vigente)}
${bloque("ESCALA_PROXIMA", "EscalaMonotributo | null", e.proxima)}`;
}

async function bajar(): Promise<{ leidas: Leida[]; error: string; respondio: boolean }> {
  const archivo = process.argv.find((a) => a.startsWith("--html="))?.slice("--html=".length);
  if (archivo) return { leidas: leerTablas(readFileSync(archivo, "utf8")), error: "", respondio: true };
  let error = "";
  let respondio = false;
  for (const url of FUENTES) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(45_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      respondio = true;
      const leidas = leerTablas(html);
      if (leidas.length) return { leidas, error: "", respondio };
      error = `${url} no tiene la tabla de categorías`;
    } catch (e) {
      error = `${url}: ${(e as Error).message}`;
    }
  }
  return { leidas: [], error, respondio };
}

async function main(): Promise<number> {
  const { leidas, error, respondio } = await bajar();
  const d = decidir(leidas, hoyAR(), { anterior: ESCALA_ANTERIOR, vigente: ESCALA_VIGENTE, proxima: ESCALA_PROXIMA });
  if (d.tipo === "escribir" || d.tipo === "verificada") {
    console.log(d.tipo === "escribir" ? `OK: ${d.que}.` : `OK: ARCA sigue con la tabla que rige desde el ${leidas.at(-1)!.desde}.`);
    if (process.argv.includes("--escribir")) writeFileSync(SALIDA, renderizar(d.escalas), "utf8");
    else console.log("(sin --escribir: no se tocó ningún archivo)");
    return 0;
  }
  if (d.tipo === "revisar") {
    // El prefijo es lo que correr.ts levanta para el aviso.
    console.error(`CONFLICTO: la tabla del monotributo no se publicó, revisar a mano ${FUENTES[0]}`);
    for (const p of d.problemas.slice(0, 5)) console.error(`CONFLICTO: ${p}`);
    return 2;
  }
  if (error) {
    console.error(`ERROR: ${error}`);
    return respondio ? 2 : 3;
  }
  console.log(`OK: ya estaba verificada hoy la tabla que rige desde el ${leidas.at(-1)!.desde}.`);
  return 0;
}

if (process.argv[1] && /gen_monotributo\.ts$/.test(process.argv[1])) {
  main()
    .then((codigo) => {
      process.exitCode = codigo;
    })
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    });
}
