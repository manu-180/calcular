// La carga automática de acuerdos (scripts/gremios) sólo publica si dos lecturas del PDF coinciden.
// Correr con: npx tsx scripts/check_gremios.ts
import assert from "node:assert/strict";
import { codigoRaro, comparar, enlaceOficial, fueraDeLugar } from "./gremios/controles.mjs";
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
  assert.throws(() => enlaceOficial(malo), undefined, malo);

const dato = '+++ b/x.ts\n+  { mesId: "enero-2027", etiqueta: "Enero 2027", porcentaje: 1.9 },\n+  // se importa del acuerdo\n+    cambios: "Se pagan $25.000: import",\n+    "vendedor-b": 1_343_091,';
assert.deepEqual(codigoRaro(dato), []);
for (const malo of ['+import fs from "node:fs";', "+const x = process.env;", "+  basicos: (() => 1)(),", '+  [].constructor("x")(),', "+  a: globalThis.x,"])
  assert.equal(codigoRaro(malo).length, 1, malo);
console.log("TODO OK");
