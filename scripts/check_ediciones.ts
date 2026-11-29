// Compuertas de la expansión de calcularya (scripts/ediciones/compuertas.ts): cuándo se suma un país,
// cuándo se espera y cuándo se frena y se revierte.
import { existsSync, readFileSync } from "node:fs";
import { decidir, prioridad, type Candidato, type Estado, type Salud } from "./ediciones/compuertas";

let fallas = 0;
function ok(cond: boolean, que: string) {
  if (!cond) {
    fallas++;
    console.error(`✗ ${que}`);
  } else console.log(`OK   ${que}`);
}

const base = (): Estado => ({
  actualizadoEl: "2026-11-29",
  intervaloDias: 21,
  indexables: { py: { desde: "2026-11-29", origen: "inicial" }, bo: { desde: "2026-11-29", origen: "inicial" } },
  ultimaSuma: null,
  pausa: null,
  demanda: { ve: 1256, mu: 654, ph: 4973 },
  historial: [],
});
const sana: Salud = { indexadas: 9, inspeccionadas: 10, impresiones7d: 1000, impresiones7dPrevios: 950 };
const enferma: Salud = { indexadas: 1, inspeccionadas: 10, impresiones7d: 40, impresiones7dPrevios: 45 };
const cand = (mercado: string, demanda: number, calidad = true, es = false): Candidato => ({
  mercado,
  demanda,
  idiomaEs: es,
  calidad: calidad ? { ok: true } : { ok: false, motivo: "sin fuente oficial conectada" },
});
const hace = (dias: number) => new Date(Date.parse("2026-12-30") - dias * 86_400_000).toISOString().slice(0, 10);
const HOY = "2026-12-30";

// Salud
ok(decidir(base(), enferma, [cand("ve", 100)], HOY).accion === "esperar", "con las ediciones actuales sin indexar, no suma");
ok(decidir(base(), { ...sana, impresiones7d: 600 }, [cand("ve", 100)], HOY).accion === "esperar", "con impresiones en caída, no suma");
ok(decidir(base(), sana, [cand("ve", 100)], HOY).accion === "promover", "sano, sin sumas previas y con candidato bueno, suma");

// Tiempo
{
  const e = { ...base(), ultimaSuma: { mercado: "ec", fecha: hace(10), salud: sana } };
  ok(decidir(e, sana, [cand("ve", 100)], HOY).accion === "esperar", "a 10 días de la última suma (intervalo 21), espera");
  const e2 = { ...base(), ultimaSuma: { mercado: "ec", fecha: hace(22), salud: sana } };
  ok(decidir(e2, sana, [cand("ve", 100)], HOY).accion === "promover", "a 22 días, suma");
}

// Calidad
{
  const d = decidir(base(), sana, [cand("ph", 5000, false), cand("ve", 100)], HOY);
  ok(d.accion === "promover" && d.mercado === "ve", "salta el candidato sin datos propios y suma el siguiente");
  ok(d.necesitanDatos.includes("ph"), "y deja anotado que ph necesita datos propios");
  const d2 = decidir(base(), sana, [cand("ph", 5000, false)], HOY);
  ok(d2.accion === "esperar" && d2.necesitanDatos.includes("ph"), "sin ningún candidato bueno, espera y pide datos");
}

// Freno
{
  const b = base();
  const e = { ...b, indexables: { ...b.indexables, ec: { desde: hace(8), origen: "expansion" as const } }, ultimaSuma: { mercado: "ec", fecha: hace(8), salud: sana } };
  const d = decidir(e, { ...sana, impresiones7d: 500 }, [cand("ve", 100)], HOY);
  ok(d.accion === "revertir" && d.mercado === "ec", "si las impresiones caen fuerte después de una suma, revierte ese país");
  const d2 = decidir(e, { ...sana, indexadas: 4 }, [cand("ve", 100)], HOY);
  ok(d2.accion === "revertir", "si cae la indexación después de una suma, revierte");
  const viejo = { ...base(), ultimaSuma: { mercado: "ec", fecha: hace(80), salud: sana } };
  ok(decidir(viejo, { ...sana, impresiones7d: 500, impresiones7dPrevios: 900 }, [cand("ve", 100)], HOY).accion === "esperar", "una caída lejos de la última suma no revierte: sólo espera");
}

// Pausa
{
  const p = { ...base(), pausa: { desde: hace(5), motivo: "x" } };
  ok(decidir(p, sana, [cand("ve", 100)], HOY).accion === "esperar", "en pausa reciente no suma aunque esté sano");
  const p2 = { ...base(), pausa: { desde: hace(15), motivo: "x" } };
  ok(decidir(p2, sana, [cand("ve", 100)], HOY).accion === "reanudar", "en pausa de 2 semanas y sano, se reanuda (sin sumar en la misma corrida)");
}

// Intervalo que se acorta
{
  const e = { ...base(), ultimaSuma: { mercado: "ec", fecha: hace(22), salud: { ...sana, impresiones7d: 800 } } };
  const d = decidir(e, { ...sana, impresiones7d: 1000 }, [cand("ve", 100)], HOY);
  ok(d.accion === "promover" && d.intervaloDias < 21 && d.intervaloDias >= 7, "si el sitio creció desde la última suma, el próximo intervalo se acorta");
  const e2 = { ...base(), intervaloDias: 7, ultimaSuma: { mercado: "ec", fecha: hace(8), salud: { ...sana, impresiones7d: 800 } } };
  ok(decidir(e2, { ...sana, impresiones7d: 2000 }, [cand("ve", 100)], HOY).intervaloDias === 7, "nunca baja de 7 días");
}

// Prioridad
{
  const l = prioridad([cand("ph", 4973), cand("ve", 1256, true, true), cand("mu", 654)]);
  ok(l.map((c) => c.mercado).join(" ") === "ph ve mu", "ordena por demanda");
  const l2 = prioridad([cand("ph", 1000), cand("ve", 900, true, true)]);
  ok(l2[0].mercado === "ve", "a demanda parecida gana el español");
  ok(decidir(base(), sana, [cand("py", 9999)], HOY).accion === "esperar", "un país ya indexable no es candidato");
}

// El estado real: cada edición indexable existe como país y el estado tiene la forma que lee el sitio.
{
  const estado = JSON.parse(readFileSync("src/motor/ediciones/estado.json", "utf8")) as Estado;
  const claves = Object.keys(estado.indexables);
  ok(claves.length >= 1, `estado.json tiene ediciones indexables (${claves.length})`);
  for (const m of claves) ok(existsSync(`src/paises/${m}/index.ts`), `${m} es una edición que existe`);
  ok(estado.intervaloDias >= 7, "el intervalo nunca baja de 7 días");
}

if (fallas) {
  console.error(`check_ediciones: ${fallas} falla(s)`);
  process.exit(1);
}
console.log("check_ediciones: OK");
