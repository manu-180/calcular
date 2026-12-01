// Pack del empleador (order bump) y oferta post-compra. docs/decisiones/pack-empleador.md.
//
// El pack se cobra en la MISMA preferencia que la planilla: `metadata.precio` sigue siendo el precio
// de la planilla y `metadata.pack` el del pack, y el pago vale si `transaction_amount` es la suma.
// La oferta post-compra es otra preferencia con `metadata.precio` rebajado y `metadata.oferta` con el
// id del pago que la habilitó: el gate de descarga de siempre (monto = metadata.precio) ya la cubre.

import {
  esPagoDePlanilla,
  precioCobrado,
  precioPackCobrado,
  productoDePago,
  type MpPayment,
  type Producto,
} from "@/lib/mp";
import { PACKS, type Pack } from "@/lib/pack-catalogo";

export { PACKS, packDe, type ConvenioPack, type Pack } from "@/lib/pack-catalogo";

export const RUTA_DESCARGA_PACK = "/api/pack-empleador/download";

/** `source` de revenue_events para lo que suma este embudo (contrato del tablero de ingresos). */
export const FUENTE_BUMP = "bump-checkout";

export function rutaEntregaPack(paymentId: string): string {
  return `${RUTA_DESCARGA_PACK}?payment_id=${encodeURIComponent(paymentId)}`;
}

/** El pack que se cobró en este pago, o null. Sólo si el pago es de una planilla con pack y la
 *  preferencia lo marcó: `metadata` la escribe únicamente nuestro servidor. */
export function packDelPago(p: MpPayment): Pack | null {
  if (!esPagoDePlanilla(p) || precioPackCobrado(p) === null) return null;
  const slug = productoDePago(p)?.slug;
  return slug ? (PACKS[slug] ?? null) : null;
}

/** Gate de la descarga del pack: aprobado, con pack, y por la suma exacta de lo que se cobró. */
export function habilitaPack(p: MpPayment): boolean {
  const pack = packDelPago(p);
  const base = precioCobrado(p);
  const extra = precioPackCobrado(p);
  if (!pack || base === null || extra === null) return false;
  return p.status === "approved" && p.currency_id === "ARS" && p.transaction_amount === base + extra;
}

// ─── Oferta post-compra ──────────────────────────────────────────────────────

export const DESCUENTO_OFERTA = 0.4;
export const VENTANA_OFERTA_HORAS = 48;

/** Precio con descuento, redondeado a «…900» como el resto del catálogo. */
export function precioOferta(p: Producto): number {
  return Math.max(900, Math.round((p.precio * (1 - DESCUENTO_OFERTA)) / 1000) * 1000 - 100);
}

/** Hasta cuándo vale la oferta que abre este pago, o null si no abre ninguna. */
export function venceOferta(p: MpPayment): Date | null {
  if (p.status !== "approved" || !esPagoDePlanilla(p)) return null;
  const t = Date.parse(p.date_approved ?? p.date_created ?? "");
  if (!Number.isFinite(t)) return null;
  return new Date(t + VENTANA_OFERTA_HORAS * 3_600_000);
}

export function ofertaVigente(p: MpPayment, ahora = Date.now()): boolean {
  const v = venceOferta(p);
  return v !== null && v.getTime() > ahora;
}

/** El id del pago que habilitó esta compra con descuento (`metadata.oferta`), o null. */
export function ofertaDelPago(p: MpPayment): string | null {
  const v = p.metadata?.oferta;
  const s = typeof v === "number" ? String(v) : typeof v === "string" ? v.trim() : "";
  return /^\d{6,20}$/.test(s) ? s : null;
}
