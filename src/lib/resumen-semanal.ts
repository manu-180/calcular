import { productoPorSlug } from "@/lib/mp";
import { NOVEDADES, SITIO, fechaEnElSitio, type Novedad } from "@/lib/novedades";

const MAXIMO = 6;
const DIA_MS = 86_400_000;

// Primero lo que mueve un sueldo o una cuota: es por lo que la gente dejó el mail.
const ORDEN = [/^(comercio|uocra|camioneros|casas)/, /^(monotributo|smvm|salario|ganancias)/, /^ipc/];
const peso = (n: Novedad) => {
  const i = ORDEN.findIndex((r) => r.test(n.serie));
  return i < 0 ? ORDEN.length : i;
};

const PLANILLAS: readonly { serie: RegExp; slug: string; frase: string }[] = [
  { serie: /^comercio/, slug: "planilla-comercio", frase: "¿Pagás sueldos de Comercio? La planilla de Excel ya trae esta escala." },
  { serie: /^uocra/, slug: "planilla-uocra", frase: "¿Pagás jornales de UOCRA? La planilla de Excel ya trae esta escala." },
  { serie: /^camioneros/, slug: "planilla-camioneros", frase: "¿Pagás sueldos de Camioneros? La planilla de Excel ya trae esta escala." },
  { serie: /casas/, slug: "planilla-casas-particulares", frase: "¿Tenés una empleada en casa? La planilla de Excel ya trae estos valores." },
  { serie: /^monotributo/, slug: "planilla-monotributo", frase: "¿Facturás como monotributista? La planilla te avisa cuánto te falta para el tope." },
  { serie: /^ipc/, slug: "planilla-alquileres", frase: "¿Alquilás una propiedad? La planilla calcula el ajuste con este IPC." },
];

export type ItemResumen = { titulo: string; detalle: string; url: string };
export type ResumenSemanal = { asunto: string; items: ItemResumen[]; quedan: number; oferta: { frase: string; url: string } | null };

const isoMenosDias = (iso: string, dias: number) => new Date(Date.parse(`${iso}T12:00:00Z`) - dias * DIA_MS).toISOString().slice(0, 10);

/** Lo que se cargó desde el lunes pasado hasta ayer. Lo de hoy entra el lunes que viene: así cada
 *  novedad viaja una sola vez aunque el envío se corra unas horas. */
export function resumenDeLaSemana(hoyISO: string, novedades: readonly Novedad[] = NOVEDADES): ResumenSemanal | null {
  const desde = isoMenosDias(hoyISO, 7);
  const semana = novedades
    .filter((n) => fechaEnElSitio(n) >= desde && fechaEnElSitio(n) < hoyISO)
    .sort((a, b) => peso(a) - peso(b) || fechaEnElSitio(b).localeCompare(fechaEnElSitio(a)));
  if (semana.length === 0) return null;
  const vende = semana.map((n) => PLANILLAS.find((p) => p.serie.test(n.serie))).find((p) => p !== undefined);
  const producto = vende ? productoPorSlug(vende.slug) : null;
  const otras = semana.length - 1;
  return {
    asunto: `${semana[0].titulo}${otras === 0 ? "" : otras === 1 ? " y otra novedad" : ` y ${otras} novedades más`}`,
    items: semana.slice(0, MAXIMO).map((n) => ({ titulo: n.titulo, detalle: n.detalle, url: `${SITIO}${n.rutas[0]}` })),
    quedan: Math.max(0, semana.length - MAXIMO),
    oferta: vende && producto ? { frase: vende.frase, url: `${SITIO}${producto.rutaLanding}` } : null,
  };
}
