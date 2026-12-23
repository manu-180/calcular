// La API de datos.gob.ar se atrasa y el CSV del mismo dataset completa la serie, pero sólo si la reproduce.
// Uso: npx tsx scripts/check_ipc_respaldo.ts
import { IPC_SERIE } from "../src/data/ipc-serie";
import { BANDA_IPC } from "../src/lib/datos-vivos";
import { completarIpc, leerCsvIpc, type PuntoIpc } from "../src/lib/datos-vivos/ipc-fuentes";

let fallas = 0;
const check = (que: string, ok: boolean, detalle?: unknown) => {
  console.log(`${ok ? "OK  " : "FAIL"} ${que}${ok ? "" : ` ${JSON.stringify(detalle)}`}`);
  if (!ok) fallas++;
};
const falla = (que: string, f: () => unknown, dice: RegExp) => {
  let mensaje = "no falló";
  try {
    f();
  } catch (e) {
    mensaje = (e as Error).message;
  }
  check(que, dice.test(mensaje), mensaje);
};

// Lo que había el 23/12/2026: la API hasta octubre y el CSV con noviembre.
const CABECERA = "indice_tiempo,ipc_ng_nacional,ipc_ng_gba,ipc_ng_pampeana,ipc_ng_nacional_tasa_variacion_mensual";
const api: PuntoIpc[] = IPC_SERIE.filter(([p]) => p <= "2026-10").map(([p, v]) => [p, v]);
const fila = ([p, v]: PuntoIpc) => `${p}-01,${v},${v},${v},`;
const csvCon = (...extra: PuntoIpc[]) => [CABECERA, ...api.map(fila), ...extra.map(fila)].join("\n");
const NOVIEMBRE: PuntoIpc = ["2026-11", 12980.678];

const leido = leerCsvIpc(`\uFEFF${csvCon(NOVIEMBRE)}\r\n`);
check("lee la columna nacional del CSV", leido.length === api.length + 1 && leido.at(-1)![1] === 12980.678, leido.at(-1));

const r = completarIpc(api, leido, BANDA_IPC);
check("suma el mes que la API todavía no tiene", r.agregados.join() === "2026-11" && r.serie.length === api.length + 1, r.agregados);
check("no toca los meses de la API", api.every(([p, v], i) => r.serie[i][0] === p && r.serie[i][1] === v));
check("un CSV más viejo que la API no agrega ni saca nada", completarIpc(api, leido.slice(0, -3), BANDA_IPC).serie.length === api.length);

falla("si difiere en un mes compartido no se usa", () => completarIpc(api, leido.map(([p, v]) => [p, p === "2026-09" ? v * 1.01 : v]), BANDA_IPC), /no coincide con la API en 2026-09/);
falla("si saltea un mes no se usa", () => completarIpc(api, [...leido.slice(0, -1), ["2026-12", 13150]], BANDA_IPC), /Hueco/);
falla("si la variación es absurda no se usa", () => completarIpc(api, [...leido.slice(0, -1), ["2026-11", 25000]], BANDA_IPC), /fuera de la banda/);
falla("si casi no comparten meses no se usa", () => completarIpc(api, leido.slice(-3), BANDA_IPC), /comparte sólo/);
falla("si cambian las columnas avisa", () => leerCsvIpc("fecha,valor\n2026-11-01,1"), /cambió de columnas/);

if (fallas) {
  console.error(`\n${fallas} FALLAS`);
  process.exit(1);
}
console.log("\nTODO OK");
