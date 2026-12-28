// El IPC sale de dos publicaciones oficiales del mismo dataset: la API de series de tiempo y su CSV. La API
// llega después: el 23/12/2026 el CSV tenía noviembre, la API seguía en octubre y el sitio lo informaba como
// «el INDEC todavía no publicó». El CSV sólo suma meses si reproduce a la API en los que comparten.

export const URL_IPC_API =
  "https://apis.datos.gob.ar/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26&format=json&limit=1000";
export const URL_IPC_CSV =
  "https://infra.datos.gob.ar/catalog/sspm/dataset/145/distribution/145.3/download/indice-precios-al-consumidor-nivel-general-base-diciembre-2016-mensual.csv";

export type PuntoIpc = [periodo: string, indice: number];

const TOLERANCIA = 1e-6;
const MIN_SOLAPE = 12;
const MAX_MESES_NUEVOS = 3;

export function leerCsvIpc(texto: string): PuntoIpc[] {
  const [cabecera, ...filas] = texto.replace(/^\uFEFF/, "").trim().split(/\r?\n/);
  const columnas = cabecera.split(",");
  const iFecha = columnas.indexOf("indice_tiempo");
  const iValor = columnas.indexOf("ipc_ng_nacional");
  if (iFecha < 0 || iValor < 0) throw new Error(`El CSV del IPC cambió de columnas: ${cabecera.slice(0, 120)}`);
  return filas.flatMap((fila): PuntoIpc[] => {
    const celdas = fila.split(",");
    const indice = Number(celdas[iValor]);
    return /^\d{4}-\d{2}-\d{2}$/.test(celdas[iFecha]) && indice > 0 ? [[celdas[iFecha].slice(0, 7), indice]] : [];
  });
}

function siguiente(periodo: string): string {
  const [a, m] = periodo.split("-").map(Number);
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
}

/** Suma a la serie de la API los meses que sólo tiene el CSV, o tira un error que explica por qué no. */
export function completarIpc(
  api: readonly PuntoIpc[],
  csv: readonly PuntoIpc[],
  banda: { min: number; max: number },
): { serie: PuntoIpc[]; agregados: string[] } {
  const deApi = new Map(api);
  let solape = 0;
  for (const [periodo, indice] of csv) {
    const oficial = deApi.get(periodo);
    if (oficial === undefined) continue;
    if (Math.abs(indice / oficial - 1) > TOLERANCIA)
      throw new Error(`El CSV no coincide con la API en ${periodo} (${indice} contra ${oficial}).`);
    solape++;
  }
  if (solape < MIN_SOLAPE) throw new Error(`El CSV comparte sólo ${solape} meses con la API.`);

  let [previo, indicePrevio] = api[api.length - 1];
  const nuevos = csv.filter(([periodo]) => periodo > previo);
  if (nuevos.length > MAX_MESES_NUEVOS) throw new Error(`El CSV trae ${nuevos.length} meses que la API no tiene: demasiados.`);
  for (const [periodo, indice] of nuevos) {
    if (periodo !== siguiente(previo)) throw new Error(`Hueco en el CSV antes de ${periodo}.`);
    const pct = (indice / indicePrevio - 1) * 100;
    if (!(pct >= banda.min && pct <= banda.max))
      throw new Error(`La variación de ${periodo} da ${pct.toFixed(1)}%, fuera de la banda (${banda.min} a ${banda.max}%).`);
    [previo, indicePrevio] = [periodo, indice];
  }
  return { serie: [...api, ...nuevos], agregados: nuevos.map(([periodo]) => periodo) };
}
