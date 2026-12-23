import type { ResultadoGremio } from "./circulares-gremios";

export type VeredictoGremio = { publico: boolean; detalle: string };
type FilaConvenio = { valorActual: string; vence: Date; venceTexto: string; accion: string; esperandoFuente?: string };

/** null = no se pudo ver: no prueba nada, y no se guarda como «no publicó». */
export function veredictoDe(r: Pick<ResultadoGremio, "estado" | "nuestras" | "pdfs">): VeredictoGremio | null {
  if (r.estado === "sin-lectura") return null;
  return r.estado === "hay-nuevas"
    ? { publico: true, detalle: r.nuestras.map(([, url]) => url).join(" · ") }
    : { publico: false, detalle: `${r.pdfs.length} PDF vistos, ninguno nuevo de nuestra rama` };
}

// El gremio pisa al calendario en las dos direcciones. Hasta el 23/12/2026 sólo se le preguntaba con la escala
// ya vencida: la de Comercio llegaba a diciembre y el acuerdo del 27/10, que la reemplazaba desde octubre,
// pasó ocho semanas sin verse.
export function aplicarVeredicto(fila: FilaConvenio, v: VeredictoGremio | null, cuando: { comprobado: string; vencida: boolean }): void {
  if (!v) return;
  if (v.publico) {
    fila.vence = new Date(Date.parse(cuando.comprobado) - 86_400_000);
    fila.venceTexto = `VENCIDA — el gremio publicó una circular sin cargar (comprobado ${cuando.comprobado})`;
    fila.valorActual = `${fila.valorActual} · ${v.detalle}`;
    fila.accion = `CARGAR YA: la circular nueva puede reemplazar meses que ya están publicados. ${fila.accion}`;
    return;
  }
  if (!cuando.vencida) return;
  fila.esperandoFuente = `el gremio todavía no publicó la circular siguiente (comprobado ${cuando.comprobado}: ${v.detalle})`;
  fila.venceTexto = `esperando al gremio (comprobado ${cuando.comprobado})`;
  fila.accion =
    "Nada que hacer todavía: el rastreador no ve ninguna circular de nuestra rama sin cargar. " +
    "Cuando el gremio publique, `npx tsx scripts/vigia/circulares-gremios.ts` la lista con su URL.";
}
