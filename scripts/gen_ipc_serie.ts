// Regenera src/data/ipc-serie.ts desde la API oficial de series de tiempo de datos.gob.ar y, para los meses
// que la API todavía no tiene, desde el CSV del mismo dataset (src/lib/datos-vivos/ipc-fuentes.ts).
// Uso: npx -y tsx scripts/gen_ipc_serie.ts   (lo corre datos-vivos todos los días)
// OJO: la API puede tardar >30s: por eso la serie se embebe en build y NUNCA se fetchea client-side.

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { BANDA_IPC } from "../src/lib/datos-vivos";
import { URL_IPC_API, URL_IPC_CSV, completarIpc, leerCsvIpc, type PuntoIpc } from "../src/lib/datos-vivos/ipc-fuentes";

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function nombrePeriodo(p: string): string {
  const [anio, mes] = p.split("-");
  return `${MESES[Number(mes) - 1]} ${anio}`;
}

async function main() {
  console.log("Descargando serie IPC (puede tardar hasta 90s)...");
  const traer = async (url: string) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} en ${new URL(url).host}`);
    return res.text();
  };
  const [textoApi, csv] = await Promise.all([
    traer(URL_IPC_API),
    traer(URL_IPC_CSV).then(leerCsvIpc).catch((e: Error) => {
      console.log(`⚠️ Sin el CSV de respaldo (${e.message}): va sólo la API.`);
      return null;
    }),
  ]);
  const api = (JSON.parse(textoApi) as { data: [string, number][] }).data
    .filter(([fecha, valor]) => typeof valor === "number" && /^\d{4}-\d{2}-\d{2}$/.test(fecha))
    .map(([fecha, valor]): PuntoIpc => [fecha.slice(0, 7), valor])
    .sort((a, b) => a[0].localeCompare(b[0]));

  let serie: PuntoIpc[] = api;
  if (csv) {
    try {
      const r = completarIpc(api, csv, BANDA_IPC);
      serie = r.serie;
      if (r.agregados.length) console.log(`🔄 La API llega hasta ${api[api.length - 1][0]}; ${r.agregados.join(", ")} sale del CSV.`);
    } catch (e) {
      console.log(`🔴 El CSV no se usa: ${(e as Error).message}`);
      process.exitCode = 2;
    }
  }

  if (serie.length < 100) throw new Error(`Serie sospechosamente corta: ${serie.length} valores`);
  if (serie[0][0] !== "2016-12" || serie[0][1] !== 100) {
    throw new Error(`La serie no arranca en 2016-12=100: ${serie[0]}`);
  }

  const ultimo = serie[serie.length - 1];
  const hoy = new Date().toISOString().slice(0, 10);
  const filas = serie.map(([p, v]) => `  ["${p}", ${v}],`).join("\n");

  const contenido = `// Serie histórica del IPC Nacional (INDEC) — nivel general, base diciembre 2016 = 100.
// GENERADO por scripts/gen_ipc_serie.ts desde datos.gob.ar (la API y el CSV del mismo dataset): NO editar a mano.
//   ${URL_IPC_API}
//   ${URL_IPC_CSV}
// Descargado el ${hoy}. Último período: ${nombrePeriodo(ultimo[0])} (índice ${ultimo[1]}).
// El INDEC publica cada mes ~día 10-15 del mes siguiente: regenerar en cada redeploy mensual.

// [período "YYYY-MM", índice]
export const IPC_SERIE: ReadonlyArray<readonly [string, number]> = [
${filas}
];

export const IPC_DESCARGADO_EL = "${hoy}";
`;

  const destino = join(import.meta.dirname, "..", "src", "data", "ipc-serie.ts");
  writeFileSync(destino, contenido, "utf8");
  console.log(`OK: ${serie.length} períodos (${serie[0][0]} → ${ultimo[0]}) → ${destino}`);
}

main().catch((e) => {
  console.error("ERROR:", e.message ?? e);
  process.exit(1);
});
