// Quien tocó «Comprar», llegó a MercadoPago y volvió sin pagar. Del 16/11 al 1/12/2026 fueron 27 de 30,
// MercadoPago no registró ni un pago rechazado (no llegaron a intentar) y 15 volvieron al sitio a los
// minutos: `comprar()` deja esta marca y el aviso `RetomarCompra` los recibe con el botón para terminar
// y la pregunta de qué los frenó. docs/decisiones/retorno-pago.md.

export const MOTIVOS_FRENO = ["precio", "que-trae", "confianza", "medio-de-pago", "despues", "mirando"] as const;
export type MotivoFreno = (typeof MOTIVOS_FRENO)[number];

export const CLAVE_PAGO_PENDIENTE = "ca_pago_pendiente";
const VIGENCIA_MS = 72 * 3_600_000;

export type PagoPendiente = { slug: string; precio: number | null; ts: number };

// Duplicado de `tituloCorto` y `rutaLanding` de src/lib/mp.ts, que lee el disco y no puede entrar al
// navegador. check_rastreo falla si se desfasan.
export const PRODUCTOS_RETORNO: Readonly<Record<string, readonly [nombre: string, landing: string]>> = {
  "planilla-comercio": ["Planilla Comercio 2026", "/planillas"],
  "planilla-uocra": ["Planilla UOCRA 2026", "/planillas/uocra"],
  "planilla-casas-particulares": ["Planilla Casas Particulares 2026", "/planillas/casas-particulares"],
  "planilla-monotributo": ["Planilla Monotributo 2026", "/planillas/monotributo"],
  "planilla-alquileres": ["Planilla de alquileres 2026", "/planillas/alquileres"],
  "informe-cuota-alimentaria": ["Informe de cuota alimentaria", "/informes/cuota-alimentaria"],
  "planilla-mi-sueldo": ["Planilla Mi Sueldo 2026", "/planillas/mi-sueldo"],
  "planilla-camioneros": ["Planilla Camioneros 2026", "/planillas/camioneros"],
  "planilla-vacaciones": ["Planilla de vacaciones 2026", "/planillas/vacaciones"],
  "planilla-plazo-fijo": ["Planilla de plazos fijos 2026", "/planillas/plazo-fijo"],
  "planilla-ganancias-sociedades": ["Planilla Ganancias de sociedades 2026", "/planillas/ganancias-sociedades"],
  "planilla-ganancias-jubilados": ["Planilla Ganancias jubilados 2026", "/planillas/ganancias-jubilados"],
  "informe-indemnizacion": ["Informe de liquidación por despido", "/informes/indemnizacion"],
  "informe-ganancias": ["Informe de Ganancias 2026", "/informes/ganancias"],
  "informe-inflacion": ["Informe de actualización por IPC", "/informes/inflacion"],
  "informe-credito-laboral": ["Informe de crédito laboral", "/informes/credito-laboral"],
};

// La marca sólo la borra la página de gracias, y mucha gente paga en la app de MercadoPago y vuelve sin
// pasar por ahí: antes de ofrecer «Terminar la compra» hay que preguntarle a la base. El 4/12/2026 el
// aviso le salió a un comprador 25 s después de pagar, lo tocó y 3 minutos después abrió un reclamo.
export function yaPago(estados: readonly unknown[]): boolean {
  return estados.some((e) => e === "pagado" || e === "pendiente" || e === "reembolsado");
}

export function serializarPendiente(slug: string, precio: number | undefined, ahora: number): string {
  return JSON.stringify({ slug, precio: precio ?? null, ts: ahora });
}

/** La marca guardada, si sigue vigente y es de un producto del catálogo. Lo que venga roto es null. */
export function leerPendiente(crudo: string | null | undefined, ahora: number): PagoPendiente | null {
  const p = abrirPendiente(crudo);
  return p && p.ts <= ahora && ahora - p.ts <= VIGENCIA_MS ? p : null;
}

export function abrirPendiente(crudo: string | null | undefined): PagoPendiente | null {
  if (!crudo) return null;
  try {
    const x: unknown = JSON.parse(crudo);
    if (typeof x !== "object" || x === null) return null;
    const { slug, precio, ts } = x as Record<string, unknown>;
    if (typeof slug !== "string" || !(slug in PRODUCTOS_RETORNO)) return null;
    if (typeof ts !== "number" || !Number.isFinite(ts)) return null;
    const p = typeof precio === "number" && Number.isFinite(precio) && precio > 0 ? precio : null;
    return { slug, precio: p, ts };
  } catch {
    return null;
  }
}

/** Páginas donde el aviso no va: la de gracias (ya pagó) borra la marca; el formulario sin JS ya es la compra. */
export function rutaSinAviso(pathname: string): "pagado" | "compra" | null {
  if (pathname.startsWith("/planillas/gracias")) return "pagado";
  if (pathname.startsWith("/planillas/comprar")) return "compra";
  return null;
}
