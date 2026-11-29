import type { CodigoMercado } from "../tipos";
import datos from "./estado.json";

// Qué ediciones de calcularya están en el índice de Google. Lo escribe scripts/ediciones/correr.ts
// (una corrida por semana, .github/workflows/ediciones.yml); a mano sólo para revertir. Una edición
// fuera de la lista sigue viva (noindex, follow) pero sale de los sitemaps y de los clústeres hreflang.
// global es la home y el x-default: siempre indexable.
export interface EstadoEdiciones {
  indexables: Record<string, { desde: string; origen: string }>;
}

const ESTADO = datos as EstadoEdiciones;

export function edicionIndexable(codigo: CodigoMercado): boolean {
  return codigo === "global" || Object.hasOwn(ESTADO.indexables, codigo);
}
