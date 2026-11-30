// Ningún dato de calcular.ar se publica sin fuente oficial, respaldo y cadencia escritos
// (.claude/rules/datos-vivos.md). Cada fila que vigila el semáforo (scripts/vigia/check-datos-vencen.ts)
// tiene que estar en el inventario (src/lib/datos-vivos/inventario.ts), y cada paso automático de
// datos-vivos tiene que existir de verdad.
import { readFileSync } from "node:fs";
import path from "node:path";
import { entradaDe, INVENTARIO_AR } from "../src/lib/datos-vivos/inventario";

let fallas = 0;
const ok = (c: boolean, q: string) => (c ? undefined : (fallas++, console.error(`✗ ${q}`)));

const raiz = path.resolve(__dirname, "..");
const semaforo = readFileSync(path.join(raiz, "scripts/vigia/check-datos-vencen.ts"), "utf8");
const literales = [...semaforo.matchAll(/campo: "([^"]+)"/g)].map((m) => m[1]);
const plantillas = [...semaforo.matchAll(/campo: `([^`]+)`/g)].map((m) => m[1].replace(/\$\{gremio\}/g, "comercio").replace(/\$\{anio\}/g, "2026"));
const gremios = [...semaforo.matchAll(/"(comercio|uocra|camioneros)"/g)].map((m) => `Escalas ${m[1]}`);
const campos = [...new Set([...literales, ...plantillas, ...gremios])];
ok(campos.length >= 15, `el semáforo vigila al menos 15 datos (encontré ${campos.length})`);
for (const c of campos) ok(entradaDe(c) !== null, `"${c}" está en el inventario`);

const pasos = readFileSync(path.join(raiz, "scripts/datos-vivos/correr.ts"), "utf8");
const idsPasos = new Set([...pasos.matchAll(/id: "([a-z-]+)",\s*que:/g)].map((m) => m[1]));
for (const e of INVENTARIO_AR) {
  ok(/^https:\/\//.test(e.fuente), `${e.clave}: fuente oficial con https`);
  ok(/^https:\/\//.test(e.respaldo) && e.respaldo !== e.fuente, `${e.clave}: tiene una fuente de respaldo distinta`);
  ok(e.cadencia.length > 5, `${e.clave}: dice cada cuánto se publica`);
  if (e.automatico) ok(idsPasos.has(e.automatico), `${e.clave}: el paso automático "${e.automatico}" existe en datos-vivos`);
}
const claves = INVENTARIO_AR.map((e) => e.clave);
ok(new Set(claves).size === claves.length, "las claves del inventario no se repiten");

if (fallas) {
  console.error(`check_inventario_datos: ${fallas} falla(s)`);
  process.exit(1);
}
console.log(`check_inventario_datos: OK (${campos.length} datos, ${INVENTARIO_AR.filter((e) => e.automatico).length} automáticos)`);
