// Para los datos que todavía se cargan a mano: cuando el calendario dice que vencieron, el Boletín
// Oficial dice si de verdad salió algo nuevo. Sin norma nueva el dato está «esperando a la fuente» (la
// página sigue con el último y no hay nada que cargar); con norma nueva queda vencido con el link.
// Las ediciones pasadas salen de la caché en disco (boletin-oficial.ts), así que mirar 60 días cuesta
// sólo la de hoy.
import { buscar, normalizar, type Aviso } from "../datos-vivos/bo";

export interface Vigilado {
  /** Prefijo del campo en el semáforo. */
  campo: string;
  /** Sobre el título normalizado (mayúsculas, sin tildes). */
  patron: RegExp;
  /** Cuántos días antes del vencimiento empezar a mirar: el organismo puede adelantarse. */
  antes: number;
}

export const VIGILADOS: readonly Vigilado[] = [
  { campo: "Días no laborables turísticos", patron: /FERIADOS|DIAS NO LABORABLES/, antes: 20 },
  { campo: "Escala del SMVM", patron: /SALARIO MINIMO|CONSEJO NACIONAL DEL EMPLEO/, antes: 20 },
  { campo: "Escalas monotributo", patron: /REGIMEN SIMPLIFICADO|MONOTRIBUTO/, antes: 20 },
  { campo: "Ventana de recategorización", patron: /REGIMEN SIMPLIFICADO|MONOTRIBUTO/, antes: 20 },
  { campo: "Pisos de la indemnización por accidente de trabajo", patron: /RIESGOS DEL TRABAJO/, antes: 20 },
];

export type Veredicto = { publico: true; avisos: Aviso[] } | { publico: false; texto: string };

export function veredicto(avisos: readonly Aviso[], patron: RegExp, desde: string, comprobado: string): Veredicto {
  const nuevos = avisos.filter((a) => a.fecha >= desde && patron.test(normalizar(a.titulo)));
  if (nuevos.length) return { publico: true, avisos: nuevos };
  return { publico: false, texto: `el Boletín Oficial no publicó nada nuevo desde el ${desde} (comprobado ${comprobado})` };
}

export function vigiladoDe(campo: string): Vigilado | null {
  return VIGILADOS.find((v) => campo.startsWith(v.campo)) ?? null;
}

/** Avisos de la primera sección desde `desde` hasta hoy que matchean alguno de los patrones. */
export async function avisosDesde(desde: string, hoy: string, patrones: readonly RegExp[]): Promise<Aviso[] | null> {
  const dias = Math.min(120, Math.max(1, Math.round((Date.parse(hoy) - Date.parse(desde)) / 86_400_000) + 1));
  const union = new RegExp(patrones.map((p) => p.source).join("|"));
  // Hasta ayer: la edición de hoy no está en caché y, si el B.O. la frena con 429, sus reintentos se
  // comían el techo del semáforo antes de llegar a los días guardados (30/11). Una norma de hoy entra mañana.
  const ayer = new Date(Date.parse(`${hoy}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  return buscar(ayer, Math.max(1, dias - 1), union);
}
