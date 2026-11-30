import { entradaDe, type EntradaInventario } from "./inventario";

export type EstadoFrescura = "atrasado" | "esperando" | "pronto" | "aldia";

export interface FilaFrescura {
  campo: string;
  valorActual: string;
  vence: string | null;
  venceTexto: string;
  accion: string;
  esperandoFuente: string | null;
  vistoEl: string;
}

export interface DatoFrescura extends FilaFrescura {
  estado: EstadoFrescura;
  /** Días hasta que vence (negativo: hace cuántos venció). */
  dias: number | null;
  inventario: EntradaInventario | null;
}

const DIA = 86_400_000;

export function estadoDe(f: Pick<FilaFrescura, "vence" | "esperandoFuente">, hoy: string): { estado: EstadoFrescura; dias: number | null } {
  if (!f.vence) return { estado: "aldia", dias: null };
  const dias = Math.round((Date.parse(f.vence) - Date.parse(hoy)) / DIA);
  // La fuente todavía no publicó el reemplazo: no hay nada que cargar, la página sigue con el último dato.
  if (f.esperandoFuente) return { estado: "esperando", dias };
  if (dias < 0) return { estado: "atrasado", dias };
  if (dias <= 7) return { estado: "pronto", dias };
  return { estado: "aldia", dias };
}

const ORDEN: Record<EstadoFrescura, number> = { atrasado: 0, esperando: 1, pronto: 2, aldia: 3 };

export function armarFrescura(filas: readonly FilaFrescura[], hoy: string): DatoFrescura[] {
  return filas
    .map((f) => ({ ...f, ...estadoDe(f, hoy), inventario: entradaDe(f.campo) }))
    .sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado] || (a.dias ?? 9999) - (b.dias ?? 9999));
}
