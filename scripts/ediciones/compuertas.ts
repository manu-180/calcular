// Decide, una vez por semana, si calcularya suma una edición más al índice de Google. Desde el 2/11/2026
// Google dejó de indexar casi todo el sitio tras sumar 42 países de golpe: se volvió a los 13 que traían
// clics y se crece de a uno, sólo con el sitio sano y midiendo cada suma antes de la siguiente.
// Puro: sin red ni disco. Lo usa scripts/ediciones/correr.ts y lo prueba scripts/check_ediciones.ts.

export type FechaISO = string;

export interface Salud {
  /** URLs de muestra de las ediciones indexables que Google tiene en el índice. */
  indexadas: number;
  inspeccionadas: number;
  /** Impresiones del sitio en los últimos 7 días con datos y en los 7 anteriores. */
  impresiones7d: number;
  impresiones7dPrevios: number;
}

export interface Estado {
  actualizadoEl: FechaISO;
  intervaloDias: number;
  indexables: Record<string, { desde: FechaISO; origen: "inicial" | "expansion" }>;
  ultimaSuma: { mercado: string; fecha: FechaISO; salud: Salud } | null;
  pausa: { desde: FechaISO; motivo: string } | null;
  /** Impresiones de octubre de 2026 por edición: la demanda que ya mostró Google antes de la caída. */
  demanda: Record<string, number>;
  historial: { fecha: FechaISO; accion: string; mercado?: string; motivo: string }[];
}

export interface Candidato {
  mercado: string;
  demanda: number;
  idiomaEs: boolean;
  calidad: { ok: true } | { ok: false; motivo: string };
}

export type Decision = {
  accion: "promover" | "esperar" | "revertir" | "reanudar";
  mercado?: string;
  motivo: string;
  intervaloDias: number;
  necesitanDatos: string[];
};

export const INTERVALO_INICIAL = 21;
export const INTERVALO_MINIMO = 7;
/** "Mayormente indexadas": al menos 6 de cada 10 URLs de muestra. */
export const MIN_INDEXADAS = 0.6;
/** Estable o en recuperación: la semana no cae más de 10 % contra la anterior. */
export const MAX_CAIDA_SEMANAL = 0.1;
/** Freno: después de una suma, una caída de 25 % de impresiones o de 20 puntos de indexación. */
export const FRENO_IMPRESIONES = 0.25;
export const FRENO_INDEXACION = 0.2;
/** El freno mira hasta 6 semanas después de la suma: más allá, una caída ya no es de ese país. */
export const VENTANA_FRENO = 42;
export const PAUSA_MINIMA = 14;
/** Bonus del español: es el idioma del 80 % de los clics de octubre. */
const PESO_ES = 1.5;

const DIA = 86_400_000;
const dias = (desde: FechaISO, hasta: FechaISO) => Math.floor((Date.parse(hasta) - Date.parse(desde)) / DIA);
const ratio = (s: Salud) => (s.inspeccionadas ? s.indexadas / s.inspeccionadas : 0);

export function prioridad(candidatos: readonly Candidato[]): Candidato[] {
  const puntaje = (c: Candidato) => c.demanda * (c.idiomaEs ? PESO_ES : 1);
  return [...candidatos].sort((a, b) => puntaje(b) - puntaje(a) || a.mercado.localeCompare(b.mercado));
}

export function saludable(s: Salud): { ok: boolean; motivo: string } {
  if (ratio(s) < MIN_INDEXADAS) return { ok: false, motivo: `Google tiene ${s.indexadas} de ${s.inspeccionadas} URLs de muestra indexadas (hace falta ${Math.round(MIN_INDEXADAS * 100)} %)` };
  if (s.impresiones7d < s.impresiones7dPrevios * (1 - MAX_CAIDA_SEMANAL)) return { ok: false, motivo: `las impresiones bajaron de ${s.impresiones7dPrevios} a ${s.impresiones7d} en una semana` };
  return { ok: true, motivo: "sitio sano" };
}

export function decidir(estado: Estado, salud: Salud, candidatos: readonly Candidato[], hoy: FechaISO): Decision {
  const fuera = candidatos.filter((c) => !estado.indexables[c.mercado]);
  const ordenados = prioridad(fuera);
  const necesitanDatos = ordenados.filter((c) => !c.calidad.ok).map((c) => c.mercado);
  const res = (accion: Decision["accion"], motivo: string, extra: Partial<Decision> = {}): Decision => ({
    accion,
    motivo,
    intervaloDias: estado.intervaloDias,
    necesitanDatos,
    ...extra,
  });

  const u = estado.ultimaSuma;
  if (u && dias(u.fecha, hoy) <= VENTANA_FRENO && estado.indexables[u.mercado]?.origen === "expansion") {
    const cayoImpr = salud.impresiones7d < u.salud.impresiones7d * (1 - FRENO_IMPRESIONES);
    const cayoIdx = ratio(salud) < ratio(u.salud) - FRENO_INDEXACION;
    if (cayoImpr || cayoIdx) {
      const motivo = cayoImpr
        ? `después de sumar ${u.mercado} las impresiones bajaron de ${u.salud.impresiones7d} a ${salud.impresiones7d}`
        : `después de sumar ${u.mercado} la indexación bajó de ${Math.round(ratio(u.salud) * 100)} % a ${Math.round(ratio(salud) * 100)} %`;
      return res("revertir", motivo, { mercado: u.mercado, intervaloDias: INTERVALO_INICIAL });
    }
  }

  const s = saludable(salud);
  if (estado.pausa) {
    if (dias(estado.pausa.desde, hoy) < PAUSA_MINIMA) return res("esperar", `en pausa desde el ${estado.pausa.desde}: ${estado.pausa.motivo}`);
    if (!s.ok) return res("esperar", `sigue en pausa: ${s.motivo}`);
    return res("reanudar", "pasaron dos semanas de pausa y el sitio está sano");
  }
  if (!s.ok) return res("esperar", s.motivo);

  let intervalo = estado.intervaloDias;
  if (u) {
    const transcurridos = dias(u.fecha, hoy);
    if (transcurridos < intervalo) return res("esperar", `faltan ${intervalo - transcurridos} días para medir la suma de ${u.mercado}`);
    // Si el sitio creció desde la última suma, la siguiente puede venir antes.
    if (salud.impresiones7d >= u.salud.impresiones7d * 1.1) intervalo = Math.max(INTERVALO_MINIMO, Math.round(intervalo * 0.75));
  }

  const elegido = ordenados.find((c) => c.calidad.ok);
  if (!elegido) return res("esperar", "ningún candidato tiene datos propios todavía", { intervaloDias: intervalo });
  return res("promover", `${elegido.mercado}: demanda ${elegido.demanda} impresiones en octubre`, { mercado: elegido.mercado, intervaloDias: intervalo });
}
