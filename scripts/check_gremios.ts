// La carga automática de acuerdos (scripts/gremios) sólo publica si dos lecturas del PDF coinciden.
// Correr con: npx tsx scripts/check_gremios.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { codigoNuevo } from "./gremios/codigo.mjs";
import { comparar, enlaceOficial, exigirOficial, fueraDeLugar } from "./gremios/controles.mjs";
import { escalas } from "./gremios/escalas";

const actual = escalas();
type Escala = Record<string, Record<string, number>>;
const copia = (e: Escala): Escala => structuredClone(e);
const leer = (e: Escala, ids: string[]) => ({ meses: ids.map((id) => ({ id, celdas: Object.entries(e[id]).map(([clave, valor]) => ({ clave, valor })) })) });

for (const [gremio, despues] of Object.entries(actual)) {
  const ids = Object.keys(despues);
  const ultimo = ids.at(-1)!;
  assert.ok(ids.every((id) => Object.keys(despues[id]).length === Object.keys(despues[ultimo]).length), `${gremio}: todos los meses tienen las mismas celdas`);
  const antes = copia(despues);
  delete antes[ultimo];
  assert.deepEqual(comparar({ antes, despues, lectura: leer(despues, [ultimo]) }), [], `${gremio}: un mes nuevo bien leído pasa`);
  assert.deepEqual(comparar({ antes: despues, despues, lectura: { meses: [] } }), [], `${gremio}: una homologación sin escala pasa`);
  assert.equal(comparar({ antes, despues, lectura: { meses: [] } }).length, 1, `${gremio}: un mes que la segunda lectura no ve frena`);
  assert.ok(comparar({ antes, despues: antes, lectura: leer(despues, [ultimo]) }).length > 0, `${gremio}: un mes sin cargar frena`);

  const clave = Object.keys(despues[ultimo])[0];
  const mal = copia(despues);
  mal[ultimo][clave] += 1;
  assert.equal(comparar({ antes, despues: mal, lectura: leer(despues, [ultimo]) }).length, 1, `${gremio}: un peso de diferencia frena`);
  const salto = copia(despues);
  salto[ultimo][clave] *= 2;
  assert.ok(comparar({ antes, despues: salto, lectura: leer(salto, [ultimo]) }).some((p) => p.includes("salta")), `${gremio}: un salto imposible frena aunque coincidan`);
  const borrado = copia(despues);
  delete borrado[ids[0]];
  assert.ok(comparar({ antes: despues, despues: borrado, lectura: { meses: [] } }).length > 0, `${gremio}: no se puede borrar un mes publicado`);
}

assert.deepEqual(fueraDeLugar(["src/data/convenios/comercio.ts", "src/data/novedades.ts", "private/planilla-comercio-2026.xlsx"]), []);
assert.deepEqual(
  fueraDeLugar(["package.json", ".github/workflows/ci.yml", "scripts/gremios/cargar.mjs", "scripts/check_gremios.ts", "src/lib/mp.ts"]).length,
  5,
  "la carga no puede tocar el cobro, el CI ni sus propios controles",
);
const PDF = "https://www.faecys.org.ar/x.pdf";
assert.equal(enlaceOficial(`https://www.faecys.org.ar/viewer.html?file=${PDF}`), PDF);
assert.equal(enlaceOficial(PDF), PDF);
for (const malo of ["https://faecys.org.ar.malo.com/x.pdf", "http://www.faecys.org.ar/x.pdf", "https://www.faecys.org.ar/v?file=https://malo.com/x.pdf", "-o/tmp/x"])
  assert.throws(() => enlaceOficial(malo), Error, malo);

assert.throws(() => exigirOficial(`https://malo.com/?file=${PDF}`), Error);

const ESCALAS = readFileSync("scripts/check_escalas_vigentes.ts", "utf8");
const COMERCIO = readFileSync("src/data/convenios/comercio.ts", "utf8");
const con = (texto: string, a: string, b: string) => {
  assert.ok(texto.includes(a), `la prueba busca «${a}»`);
  return texto.replace(a, b);
};
const TRAMO = '["febrero-2027", 1.018],';
assert.deepEqual(codigoNuevo(ESCALAS, con(ESCALAS, TRAMO, `${TRAMO}\n  ["marzo-2027", 1.02],`)), [], "sumar un tramo es un dato");
assert.deepEqual(codigoNuevo(ESCALAS, con(ESCALAS, 'id === "mayo-2027"', 'id === "agosto-2027"')), [], "cambiar un mes es un dato");
const MES = "export const MESES_COMERCIO: MesComercio[] = [";
assert.deepEqual(codigoNuevo(COMERCIO, con(COMERCIO, MES, `${MES}\n  { id: "junio-2027", basicos: { "vendedor-b": 1_400_000 }, cambios: "import de $1" },`)), [], "sumar un mes es un dato");
const UOCRA = readFileSync("src/data/convenios/uocra.ts", "utf8");
const RESPALDO = "const UOCRA_RESPALDOS = [";
assert.deepEqual(codigoNuevo(UOCRA, con(UOCRA, RESPALDO, `${RESPALDO}\n  { desde: 202703, fuentes: [UOCRA_FUENTES.acuerdoTramo4], homologacion: UOCRA_HOMOLOGACIONES.tramo4 },`)), [], "sumar un respaldo es un dato");
const UOCRA_577 = readFileSync("src/data/convenios/uocra-577.ts", "utf8");
const FILAS = "[[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]]";
assert.deepEqual(codigoNuevo(UOCRA_577, con(UOCRA_577, "    },\n  },\n];", `    },\n  },\n  { mes: 3, anio: 2027, jornales: { canalizacion: ${FILAS}, lineas: ${FILAS}, empalme: ${FILAS} } },\n];`)), [], "sumar un mes del 577 es un dato");
const CAMIONEROS = readFileSync("src/data/convenios/camioneros.ts", "utf8");
const TABLA = "export const ESCALAS_POR_MES: Record<string, Record<CategoriaCamionerosId, number>> = {";
assert.deepEqual(codigoNuevo(CAMIONEROS, con(CAMIONEROS, TABLA, `${TABLA}\n  "marzo-2027": { peon: 1.5 },`)), [], "sumar un mes de camioneros es un dato");
for (const [a, b] of [
  ["let fallas = 0;", "let fallas = -1e9;"],
  ["let fallas = 0;", "let fallas = 1000;"],
  ["const mesC = (id: string) => MESES_COMERCIO.find((m) => m.id === id);", "const mesC = globalThis.eval;"],
  ["> 2;", ">= 2;"],
  ["> 2;", "> 9000;"],
])
  assert.ok(codigoNuevo(ESCALAS, con(ESCALAS, a, b)).length > 0, `${b} no es un dato`);
for (const malo of [
  'import fs from "node:fs";',
  'import("node:fs");',
  "const x = { a: (() => 1)() };",
  'const x = [][("cons" + "tructor") as never];',
  "const x = `${process.env.PATH}`;",
  "// nada\u2028globalThis.eval(1);",
  "check.call(null, 1);",
  "const x = {",
])
  assert.ok(codigoNuevo(ESCALAS, `${ESCALAS}\n${malo}\n`).length > 0, malo);
console.log("TODO OK");
