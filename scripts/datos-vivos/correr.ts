// El motor de datos vivos de calcular.ar. Lo corre .github/workflows/datos-vivos.yml varias veces
// por día; también se puede correr a mano: `npx -y tsx scripts/datos-vivos/correr.ts`.
//
// QUÉ HACE, en orden:
//   1. Corre cada actualizador (fuentes oficiales: INDEC, BCRA, ANSES/B.O., datos.gob.ar).
//   2. Si un paso cambió archivos, corre SUS checks. Si alguno sale rojo, revierte ESE paso y lo
//      anota: un dato que no pasa su verificación no se publica, pero tampoco frena a los demás.
//   3. Un cambio que es sólo la fecha de consulta ("Descargado el …") se descarta, salvo que la
//      fecha guardada tenga más de 7 días: así el "verificado el" del sitio no envejece, pero no se
//      redeploya todos los días por nada.
//   4. Si quedó algún cambio real, lo anota en el registro de /novedades (scripts/datos-vivos/
//      novedades.ts), regenera las planillas y corre check-all completo (la puerta de siempre).
//      Rojo → vuelve a armar la corrida paso por paso (cada paso aceptado quedó en un commit local)
//      y descarta sólo los pasos que ponen rojas las suites que fallaron; con el resto corre
//      check-all otra vez. Si sigue rojo, revierte todo y avisa.
//   5. Corre el semáforo (scripts/vigia/check-datos-vencen.ts), que mira lo que NO se puede cargar
//      solo (circulares de gremios, PDFs de ARCA, resoluciones que no pasaron el ancla).
//   6. Deja .datos-vivos/resumen.json, .datos-vivos/alerta.md (vacío si no hay nada que avisar) y
//      .datos-vivos/commit.txt. Commitear, pushear y abrir el issue lo hace el workflow.
//
// Sale 0 aunque algo haya fallado: los fallos van al resumen y a la alerta, no al exit code (un
// workflow rojo todos los días por una fuente caída entrena a ignorarlo).

import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { hoyAR } from "../../src/lib/hoy";

const RAIZ = resolve(import.meta.dirname, "..", "..");
const SALIDA = resolve(RAIZ, ".datos-vivos");
const DIAS_REFRESCO_FECHA = 7;

// dependeDe: pasos que leen lo que escribió otro (plazofijo deriva la inflación de IPC_SERIE). Si la
// puerta descarta ese otro, se descartan con él: si no, publicarían un dato hecho con uno que no salió.
// despues: scripts que completan el paso antes de sus checks (ANSES deja la resolución en
// gen_jubilaciones.ts, y check_jubilaciones mira la serie que ese script regenera).
type Paso = { id: string; que: string; script: string; args?: string[]; checks: string[]; timeoutS?: number; dependeDe?: string[]; despues?: string[] };

const PASOS: Paso[] = [
  { id: "ipc", que: "Serie del IPC (INDEC vía datos.gob.ar)", script: "scripts/gen_ipc_serie.ts", checks: ["check_inflacion"] },
  {
    id: "monotributo",
    que: "Escala del monotributo (tabla de ARCA)",
    script: "scripts/gen_monotributo.ts",
    args: ["--escribir"],
    // check_prefill_planillas queda para la puerta: mira todas las planillas, y las de los gremios recién se
    // regeneran ahí.
    checks: ["check_monotributo", "check_obra_social_monotributo", "check_plataformas", "check_planilla_monotributo"],
    dependeDe: ["ipc"],
    despues: ["scripts/gen_planilla_monotributo.ts"],
  },
  { id: "plazofijo", que: "TNA (BCRA) e inflación de referencia de /plazo-fijo", script: "scripts/datos-vivos/rotar_plazofijo.ts", checks: ["check_plazofijo", "check_datos-vivos"], dependeDe: ["ipc"] },
  { id: "canasta-basica", que: "Canasta básica CBA/CBT (INDEC)", script: "scripts/gen_canasta_basica.ts", checks: ["check_canasta_basica"] },
  { id: "canasta-crianza", que: "Canasta de crianza (INDEC)", script: "scripts/gen_canasta_crianza.ts", checks: ["check_canasta_crianza", "check_cuota_alimentaria"], dependeDe: ["ipc"] },
  { id: "cotidianos", que: "Precios del INDEC y de la nafta para «¿Cuántas horas de trabajo te cuesta?»", script: "scripts/horas/actualizar_cotidianos_ar.ts", args: ["--si-toca"], checks: ["check_horas_ar"], timeoutS: 900 },
  {
    id: "anses",
    que: "Resoluciones de ANSES y decreto del bono (Boletín Oficial)",
    script: "scripts/datos-vivos/cargar_anses.ts",
    checks: ["check_jubilaciones", "check_asignaciones", "check_puam", "check_pnc", "check_edad_avanzada", "check_descuento_pami", "check_garantia_82", "check_sueldo"],
    // 45 ediciones del B.O. con esperas por 429: con 600 s se cortó el 28/11/2026 (exit 124).
    timeoutS: 1500,
    despues: ["scripts/gen_jubilaciones.ts"],
  },
  { id: "aportes-casas", que: "Aportes, contribuciones y ART de casas particulares (PDF de ARCA)", script: "scripts/gen_aportes_casas.ts", args: ["--escribir"], checks: ["check_aportes_casas", "check_art_casas_particulares", "check_deduccion_domestica"] },
  { id: "uma", que: "UMA de honorarios (resoluciones de la CSJN)", script: "scripts/gen_uma.ts", args: ["--escribir"], checks: ["check_honorarios_periciales"], timeoutS: 600 },
  { id: "jubilaciones", que: "Serie del haber mínimo (ANSES vía datos.gob.ar)", script: "scripts/gen_jubilaciones.ts", checks: ["check_jubilaciones"] },
  { id: "vigencias", que: "Mes vigente de cada dato elegido por fecha", script: "scripts/datos-vivos/vigencias.ts", checks: [] },
];

type Resultado = {
  id: string;
  que: string;
  estado: "sin-cambios" | "actualizado" | "solo-fecha" | "rechazado" | "fuente-caida" | "aviso" | "error";
  detalle: string;
  archivos: string[];
};

// Identidad fija para los commits de andamio de la puerta: el runner de Actions no tiene una, y sin
// ella el cherry-pick del rearmado falla y la puerta deja todo afuera (corrida del 28/11/2026).
const IDENTIDAD = { GIT_AUTHOR_NAME: "datos-vivos", GIT_AUTHOR_EMAIL: "datos-vivos@localhost", GIT_COMMITTER_NAME: "datos-vivos", GIT_COMMITTER_EMAIL: "datos-vivos@localhost" };

function git(args: string[]): string {
  return execFileSync("git", args, { cwd: RAIZ, encoding: "utf8", env: { ...process.env, ...IDENTIDAD } });
}

function tsx(script: string, args: string[] = [], timeoutS = 300) {
  const r = spawnSync("npx", ["-y", "tsx", script, ...args], {
    cwd: RAIZ,
    encoding: "utf8",
    shell: process.platform === "win32",
    timeout: timeoutS * 1000,
    maxBuffer: 32 * 1024 * 1024,
  });
  const salida = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim();
  return { code: r.status ?? (r.error ? 124 : 1), salida };
}

function cambiados(): Set<string> {
  const s = new Set<string>();
  for (const l of git(["status", "--porcelain", "--untracked-files=all", "--", "src", "scripts", "private"]).split("\n")) {
    if (l.trim()) s.add(l.slice(3).trim());
  }
  return s;
}

function revertir(archivos: string[]): void {
  const rastreados = archivos.filter((f) => git(["ls-files", "--", f]).trim());
  const nuevos = archivos.filter((f) => !rastreados.includes(f));
  if (rastreados.length) git(["checkout", "--", ...rastreados]);
  if (nuevos.length) git(["clean", "-fq", "--", ...nuevos]);
}

const RE_FECHA = /Descargado el|Consultado:|consultadoEl|IPC_DESCARGADO_EL/;

/** "solo-fecha" si todo lo que cambió son líneas de fecha de consulta; devuelve también la fecha vieja. */
function soloFecha(archivos: string[]): { soloFecha: boolean; fechaVieja: string | null } {
  let fechaVieja: string | null = null;
  for (const f of archivos) {
    if (!git(["ls-files", "--", f]).trim()) return { soloFecha: false, fechaVieja };
    const diff = git(["diff", "-U0", "--", f]).split("\n").filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l));
    if (diff.length === 0) continue;
    if (!diff.every((l) => RE_FECHA.test(l))) return { soloFecha: false, fechaVieja };
    for (const l of diff.filter((x) => x.startsWith("-"))) {
      const m = l.match(/\d{4}-\d{2}-\d{2}/);
      if (m && (!fechaVieja || m[0] < fechaVieja)) fechaVieja = m[0];
    }
  }
  return { soloFecha: true, fechaVieja };
}

const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

function correrChecks(checks: string[]): string[] {
  const rojos: string[] = [];
  for (const c of checks) {
    const r = tsx(`scripts/${c}.ts`, [], 300);
    if (r.code !== 0) rojos.push(`${c}: ${r.salida.split("\n").filter((l) => /FAIL|Error|❌/.test(l)).slice(0, 4).join(" | ") || `exit ${r.code}`}`);
  }
  return rojos;
}

// Cada paso aceptado queda en un commit local que nunca se pushea: al final se deshace con reset --soft
// y el workflow commitea el árbol como siempre. Sirve para la puerta: del 12/10 al 28/11/2026 un solo
// check rojo (el IPC nuevo contra un haber de ANSES sin cargar) tiraba la corrida entera, IPC,
// canastas y ANSES incluidos, y lo descartado salía de la ventana de búsqueda del B.O. sin publicarse.
function commitPaso(id: string): void {
  git(["add", "-A", "--", "src", "scripts", "private"]);
  git(["commit", "-q", "--allow-empty", "-m", `datos-vivos: paso ${id}`]);
}

const suitesRojas = (salida: string) => [...new Set([...salida.matchAll(/❌\s+(check[\w-]+)\.ts/g)].map((m) => m[1]))];

// Reaplica los pasos de a uno sobre `base` y deja afuera los que ponen roja alguna de `suites`.
function rearmar(base: string, pasos: { id: string; commit: string }[], suites: string[]) {
  const dependencias = new Map(PASOS.map((p) => [p.id, p.dependeDe ?? []]));
  git(["reset", "-q", "--hard", base]);
  const quedan: string[] = [];
  const afuera: { id: string; motivo: string }[] = [];
  for (const p of pasos) {
    const caida = (dependencias.get(p.id) ?? []).find((d) => afuera.some((a) => a.id === d));
    if (caida) {
      afuera.push({ id: p.id, motivo: `depende de ${caida}, que quedó afuera` });
      continue;
    }
    try {
      git(["cherry-pick", "--allow-empty", "--keep-redundant-commits", p.commit]);
    } catch {
      try { git(["cherry-pick", "--abort"]); } catch { /* no había nada a medias */ }
      afuera.push({ id: p.id, motivo: "choca con un paso anterior" });
      continue;
    }
    const rojos = correrChecks(suites);
    if (rojos.length) {
      git(["reset", "-q", "--hard", "HEAD~1"]);
      afuera.push({ id: p.id, motivo: rojos.join(" · ") });
    } else quedan.push(p.id);
  }
  return { quedan, afuera };
}

function main(): void {
  mkdirSync(SALIDA, { recursive: true });
  const hoy = hoyAR();
  const resultados: Resultado[] = [];
  const sucioAntes = cambiados();
  if (sucioAntes.size) {
    console.error(`❌ El árbol ya tiene cambios antes de empezar (${[...sucioAntes].join(", ")}): no mezclo.`);
    process.exit(1);
  }
  const base = git(["rev-parse", "HEAD"]).trim();
  const aceptados: { id: string; commit: string }[] = [];

  for (const p of PASOS) {
    const antes = cambiados();
    let r = tsx(p.script, p.args, p.timeoutS ?? 300);
    if ((r.code === 0 || r.code === 2) && cambiados().size > antes.size) {
      for (const extra of p.despues ?? []) {
        const e = tsx(extra, [], 300);
        if (e.code !== 0) {
          r = { code: 1, salida: `${r.salida}\n❌ ${extra} falló: ${e.salida.split("\n").slice(-3).join(" | ")}` };
          break;
        }
      }
    }
    const archivos = [...cambiados()].filter((f) => !antes.has(f));
    const ultimas = r.salida.split("\n").filter((l) => /[🔄🔴⚠️✓⏳❌]|OK|ERROR|CONFLICTO/.test(l)).slice(-6).join(" | ");
    console.log(`\n── ${p.id}: ${p.que}\n${r.salida.split("\n").slice(-8).join("\n")}`);

    if (r.code !== 0 && r.code !== 2) {
      revertir(archivos);
      resultados.push({ id: p.id, que: p.que, estado: r.code === 3 ? "fuente-caida" : "error", detalle: ultimas || `exit ${r.code}`, archivos: [] });
      continue;
    }
    if (archivos.length === 0) {
      resultados.push({ id: p.id, que: p.que, estado: r.code === 2 ? "aviso" : "sin-cambios", detalle: ultimas, archivos: [] });
      continue;
    }
    const sf = soloFecha(archivos);
    if (sf.soloFecha && (!sf.fechaVieja || dias(sf.fechaVieja, hoy) < DIAS_REFRESCO_FECHA)) {
      revertir(archivos);
      resultados.push({ id: p.id, que: p.que, estado: r.code === 2 ? "aviso" : "sin-cambios", detalle: `${ultimas} (sólo cambió la fecha de consulta: no se publica)`, archivos: [] });
      continue;
    }
    const rojos = correrChecks(p.checks);
    if (rojos.length) {
      revertir(archivos);
      resultados.push({ id: p.id, que: p.que, estado: "rechazado", detalle: `El dato nuevo NO pasó sus checks y se descartó: ${rojos.join(" · ")}`, archivos });
      continue;
    }
    commitPaso(p.id);
    aceptados.push({ id: p.id, commit: git(["rev-parse", "HEAD"]).trim() });
    resultados.push({
      id: p.id,
      que: p.que,
      estado: sf.soloFecha ? "solo-fecha" : r.code === 2 ? "aviso" : "actualizado",
      detalle: sf.soloFecha ? `fecha de consulta refrescada (la guardada era del ${sf.fechaVieja})` : ultimas,
      archivos,
    });
  }

  let puerta: "sin-cambios" | "verde" | "roja" = "sin-cambios";
  let puertaDetalle = "";
  let novedadesRegistradas: string[] = [];
  const hayPasos = () => git(["rev-parse", "HEAD"]).trim() !== base;
  const generar = () => {
    // Antes de check-all: si la puerta sale roja, el revert de abajo se lleva también estas entradas
    // y /novedades nunca anuncia un dato que no se publicó.
    const n = tsx("scripts/datos-vivos/novedades.ts");
    novedadesRegistradas = n.salida.split("\n").filter((l) => l.startsWith("+ novedad registrada:"));
    console.log(`\n── novedades\n${n.salida}`);
    // Los .xlsx de private/ los compara check-all (check_planilla_*) contra src/data. Sin regenerarlos
    // con el dato nuevo, la puerta salía roja en CADA corrida con cambios: del 28/9 al 6/10/2026 no se
    // publicó nada (TNA y aportes de ARCA de septiembre listos y descartados). Se commitean con el dato.
    const g = tsx("scripts/gen_planilla_todas.ts", [], 600);
    if (g.code !== 0) console.log(`\n── planillas: gen_planilla_todas salió ${g.code}\n${g.salida.split("\n").slice(-6).join("\n")}`);
  };
  if (hayPasos()) {
    generar();
    const r = tsx("scripts/check-all.ts", [], 1500);
    if (r.code === 0) {
      puerta = "verde";
    } else {
      const detalle = r.salida.split("\n").filter((l) => /❌|FAIL/.test(l)).slice(0, 10).join("\n");
      const suites = suitesRojas(r.salida);
      revertir([...cambiados()]);
      const { quedan, afuera } = suites.length ? rearmar(base, aceptados, suites) : { quedan: [] as string[], afuera: [] as { id: string; motivo: string }[] };
      let segunda: ReturnType<typeof tsx> | null = null;
      if (quedan.length && hayPasos()) {
        console.log(`\n── puerta roja (${suites.join(", ")}): sigo con ${quedan.join(", ")}; afuera: ${afuera.map((a) => a.id).join(", ") || "nada"}`);
        novedadesRegistradas = [];
        generar();
        segunda = tsx("scripts/check-all.ts", [], 1500);
      }
      if (segunda?.code === 0) {
        puerta = "verde";
        puertaDetalle = `La primera pasada salió roja:\n${detalle}\n\nSe publicó el resto, sin: ${afuera.map((a) => a.id).join(", ")}`;
        for (const a of afuera) {
          const res = resultados.find((x) => x.id === a.id);
          if (res) Object.assign(res, { estado: "rechazado", detalle: `Pasó sus checks pero pone rojo check-all, se descartó: ${a.motivo}`, archivos: [] });
        }
      } else {
        puerta = "roja";
        const otra = segunda ? segunda.salida.split("\n").filter((l) => /❌|FAIL/.test(l)).slice(0, 10).join("\n") : "";
        puertaDetalle = otra ? `${detalle}\n\nSin ${afuera.map((a) => a.id).join(", ")}, siguió rojo:\n${otra}` : detalle;
        if (otra) console.log(`\n── la segunda pasada también salió roja\n${otra}`);
        revertir([...cambiados()]);
        git(["reset", "-q", "--hard", base]);
      }
    }
  }
  // Los commits de cada paso son sólo andamio: el árbol queda con los cambios sin commitear, como antes.
  git(["reset", "-q", "--soft", base]);
  git(["reset", "-q"]);

  const semaforo = tsx("scripts/vigia/check-datos-vencen.ts", ["--json", ".datos-vivos/frescura.json"], 900).salida;
  console.log(`\n── semáforo\n${semaforo}`);
  const lineasSemaforo = semaforo.split("\n").map((l) => l.trimEnd());
  // Mismo contrato que el detector: sólo hay algo que avisar si hay veredicto ⛔ (vencido Y con
  // reemplazo publicado). Un 🔴 "vence esta semana" cuya fuente todavía no publicó no es accionable:
  // avisarlo entrena a ignorar el aviso.
  const veredicto = lineasSemaforo.find((l) => l.trimStart().startsWith("⛔"));
  const vencidos = veredicto
    ? [veredicto.trim(), ...lineasSemaforo.filter((l) => /^\s*🔴/.test(l)).map((l) => l.replace(/\s{2,}/g, " · ").trim())]
    : [];

  const actualizados = resultados.filter((r) => r.estado === "actualizado" || r.estado === "solo-fecha" || (r.estado === "aviso" && r.archivos.length));
  const problemas = resultados.filter((r) => ["rechazado", "error", "aviso"].includes(r.estado));
  const hayCambios = puerta === "verde" && cambiados().size > 0;

  const resumen = { hoy, puerta, puertaDetalle, hayCambios, resultados, vencidos };
  writeFileSync(resolve(SALIDA, "resumen.json"), JSON.stringify(resumen, null, 2));

  const titulos = actualizados.map((r) => r.id).join(", ");
  writeFileSync(
    resolve(SALIDA, "commit.txt"),
    `datos-vivos: ${titulos || "sin cambios"} (${hoy})\n\n` +
      actualizados.map((r) => `- ${r.que}: ${r.detalle}`).join("\n") +
      (novedadesRegistradas.length ? `\n\nNovedades:\n${novedadesRegistradas.map((l) => `- ${l.replace("+ novedad registrada: ", "")}`).join("\n")}` : "") +
      "\n\nCommit automático del workflow datos-vivos: cada dato pasó sus checks y check-all completo.\n",
  );

  const alerta: string[] = [];
  if (puerta === "roja") alerta.push(`### 🔴 check-all salió rojo con los datos nuevos\nNo se publicó nada de esta corrida.\n\n\`\`\`\n${puertaDetalle}\n\`\`\``);
  for (const r of problemas) alerta.push(`### ${r.estado === "rechazado" || r.estado === "error" ? "🔴" : "🟡"} ${r.que} — ${r.estado}\n${r.detalle}`);
  if (vencidos.length) alerta.push(`### Semáforo: datos que hay que cargar a mano\n${vencidos.map((v) => `- ${v}`).join("\n")}\n\nDetalle: \`npx -y tsx scripts/vigia/check-datos-vencen.ts\``);
  writeFileSync(
    resolve(SALIDA, "alerta.md"),
    alerta.length
      ? `Corrida del ${hoy}. calcular.ar sigue sirviendo el dato anterior (con su fecha a la vista) hasta que esto se resuelva.\n\n${alerta.join("\n\n")}\n`
      : "",
  );

  const tabla = resultados.map((r) => `| ${r.id} | ${r.estado} | ${r.detalle.replace(/\|/g, "/").slice(0, 300)} |`).join("\n");
  const md = `## datos-vivos · ${hoy}\n\nPuerta check-all: **${puerta}** · cambios a publicar: **${hayCambios ? "sí" : "no"}**\n\n| paso | estado | detalle |\n|---|---|---|\n${tabla}\n\n${vencidos.length ? `**Semáforo:**\n${vencidos.map((v) => `- ${v}`).join("\n")}` : "Semáforo: nada vencido."}\n`;
  writeFileSync(resolve(SALIDA, "resumen.md"), md);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, md, { flag: "a" });
  console.log(`\n${md}`);
}

main();
