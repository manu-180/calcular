import { PRODUCTOS, type Producto, type ProductoSlug } from "@/lib/mp";

export type Plan = "mensual" | "anual";

export const FUENTE = "suscripcion-planilla";

export type OfertaSuscripcion = {
  producto: Producto;
  nombre: string;
  mensual: number;
  anual: number;
};

// Precio del 1/12/2026 (docs/decisiones/suscripcion-planilla.md): panel de 20 compradores armado con
// las 26 ventas reales. Punto de indiferencia ~$3.000/mes y la objeción que más pesó fue «pago los
// meses sin paritaria»: por eso el anual sale como 8,6 meses. Casas Particulares va más abajo porque
// la paga una familia de su bolsillo, igual que su planilla suelta. Ningún precio de acá puede
// coincidir con uno de PRODUCTOS: el webhook de pagos sueltos valida por monto exacto.
export const SUSCRIPCIONES: Partial<Record<ProductoSlug, OfertaSuscripcion>> = {
  "planilla-comercio": { producto: PRODUCTOS["planilla-comercio"], nombre: "Comercio", mensual: 2900, anual: 24900 },
  "planilla-uocra": { producto: PRODUCTOS["planilla-uocra"], nombre: "UOCRA", mensual: 2900, anual: 24900 },
  "planilla-camioneros": { producto: PRODUCTOS["planilla-camioneros"], nombre: "Camioneros", mensual: 2900, anual: 24900 },
  "planilla-casas-particulares": {
    producto: PRODUCTOS["planilla-casas-particulares"],
    nombre: "Casas Particulares",
    mensual: 1900,
    anual: 15900,
  },
};

export function ofertaDe(slug: string | null | undefined): OfertaSuscripcion | null {
  return (slug && SUSCRIPCIONES[slug as ProductoSlug]) || null;
}

export function precioPlan(o: OfertaSuscripcion, plan: Plan): number {
  return plan === "anual" ? o.anual : o.mensual;
}

/** Lo que MP muestra en el checkout y en el resumen. MP rechaza más de 60 caracteres (400 «reason has
 *  more than 60 characters», visto en producción el 1/12/2026 con Casas Particulares). */
export function motivo(o: OfertaSuscripcion, plan: Plan): string {
  return `Planilla ${o.nombre} siempre al día (${plan})`;
}

export function esPlan(x: unknown): x is Plan {
  return x === "mensual" || x === "anual";
}

/** `suscripcion:<producto>:<plan>:<uuid de ca_suscripciones>`. MP la copia a cada cobro. */
export function referencia(slug: ProductoSlug, plan: Plan, id: string): string {
  return `suscripcion:${slug}:${plan}:${id}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function idDeReferencia(ref: string | null | undefined): string | null {
  const partes = String(ref ?? "").split(":");
  if (partes[0] !== "suscripcion" || partes.length !== 4) return null;
  return UUID.test(partes[3]) ? partes[3].toLowerCase() : null;
}

export function esReferenciaSuscripcion(ref: string | null | undefined): boolean {
  return String(ref ?? "").startsWith("suscripcion:");
}
