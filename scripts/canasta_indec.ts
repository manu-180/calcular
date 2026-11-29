// La API de datos.gob.ar sube la CBA/CBT semanas después de que el INDEC publica su planilla
// (28/11/2026: el INDEC tenía octubre desde el 13/11 y la API seguía en septiembre). Los meses que
// faltan se toman de serie_cba_cbt.xls, pero sólo si la planilla reproduce exactamente a la API en
// los meses que comparten: si no, cambió de significado y no se publica nada de ella.

export type FilaCanasta = { periodo: string; cba: number; cbt: number };

const MESES_EN: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

/** "Oct-26" (como lo formatea SheetJS) → "2026-10". */
export function periodoDeEtiqueta(etiqueta: string): string | null {
  const m = /^([A-Za-z]{3})-(\d{2})$/.exec(etiqueta.trim());
  if (!m) return null;
  const mes = MESES_EN[m[1].toLowerCase()];
  return mes ? `20${m[2]}-${mes}` : null;
}

function numero(v: unknown): number | null {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return null;
  const n = Number(v.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

/**
 * Filas de la hoja CBA-CBT, como matriz de celdas formateadas: [mes, CBA, inversa de Engel, CBT].
 * Se corta en el primer bloque: debajo vienen las variaciones con el mismo formato de mes.
 */
export function filasDeHoja(celdas: unknown[][]): (FilaCanasta & { engel: number })[] {
  const filas: (FilaCanasta & { engel: number })[] = [];
  for (const fila of celdas) {
    const periodo = typeof fila[0] === "string" ? periodoDeEtiqueta(fila[0]) : null;
    const cba = numero(fila[1]);
    const engel = numero(fila[2]);
    const cbt = numero(fila[3]);
    if (!periodo || cba === null || engel === null || cbt === null) {
      if (filas.length > 0 && typeof fila[0] === "string" && /variaci/i.test(fila[0])) break;
      continue;
    }
    if (filas.length > 0 && periodo <= filas[filas.length - 1].periodo) break;
    filas.push({ periodo, cba, cbt, engel });
  }
  return filas;
}

const TOLERANCIA = 1e-4;
const MAX_MESES_NUEVOS = 3;
const MIN_SOLAPE = 12;

/** Suma a la serie de la API los meses que sólo tiene la planilla del INDEC, o explica por qué no. */
export function completarConIndec(
  api: FilaCanasta[],
  indec: (FilaCanasta & { engel: number })[],
): { filas: FilaCanasta[]; agregados: string[] } {
  const porPeriodo = new Map(indec.map((f) => [f.periodo, f]));
  let solape = 0;
  for (const a of api) {
    const i = porPeriodo.get(a.periodo);
    if (!i) continue;
    if (Math.abs(i.cba / a.cba - 1) > TOLERANCIA || Math.abs(i.cbt / a.cbt - 1) > TOLERANCIA) {
      throw new Error(
        `La planilla del INDEC no coincide con la API en ${a.periodo} (CBA ${i.cba} vs ${a.cba}, CBT ${i.cbt} vs ${a.cbt}).`,
      );
    }
    solape++;
  }
  if (solape < MIN_SOLAPE) throw new Error(`La planilla del INDEC comparte sólo ${solape} meses con la API.`);

  const ultimo = api[api.length - 1].periodo;
  const nuevos = indec.filter((f) => f.periodo > ultimo);
  if (nuevos.length > MAX_MESES_NUEVOS) {
    throw new Error(`La planilla del INDEC trae ${nuevos.length} meses que la API no tiene: demasiados.`);
  }
  let previo = ultimo;
  for (const f of nuevos) {
    if (f.periodo !== siguientePeriodo(previo)) throw new Error(`Hueco en la planilla del INDEC antes de ${f.periodo}.`);
    // La planilla redondea la inversa de Engel a 2 decimales.
    if (Math.abs(f.cbt / f.cba - f.engel) > 0.006) {
      throw new Error(`En ${f.periodo} CBT/CBA = ${(f.cbt / f.cba).toFixed(4)} no da la inversa de Engel ${f.engel}.`);
    }
    previo = f.periodo;
  }
  return {
    filas: [...api, ...nuevos.map(({ periodo, cba, cbt }) => ({ periodo, cba, cbt }))],
    agregados: nuevos.map((f) => f.periodo),
  };
}

function siguientePeriodo(p: string): string {
  const [a, m] = p.split("-").map(Number);
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
}
