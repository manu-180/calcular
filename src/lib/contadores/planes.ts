// Planes del Plan Contadores. Precio y topes viven sólo acá: la página, el cobro, la API y el panel
// leen de este archivo. Por qué estos números: docs/decisiones/contadores.md.

export type PlanPagoId = "inicial" | "estudio" | "pro";
export type PlanId = "gratis" | PlanPagoId;

export type Plan = {
  id: PlanId;
  nombre: string;
  precio: number;
  clientes: number;
  pedidosApi: number;
  paraQuien: string;
};

export const PLANES: Record<PlanId, Plan> = {
  gratis: { id: "gratis", nombre: "Gratis", precio: 0, clientes: 1, pedidosApi: 300, paraQuien: "Para probar la API y el widget" },
  inicial: { id: "inicial", nombre: "Inicial", precio: 14_900, clientes: 5, pedidosApi: 3_000, paraQuien: "Contador que liquida para pocos clientes" },
  estudio: { id: "estudio", nombre: "Estudio", precio: 29_900, clientes: 30, pedidosApi: 30_000, paraQuien: "Estudio chico con varias carteras" },
  pro: { id: "pro", nombre: "Pro", precio: 59_900, clientes: 150, pedidosApi: 300_000, paraQuien: "Estudio grande o software de sueldos" },
};

export const PLANES_PAGOS: Plan[] = [PLANES.inicial, PLANES.estudio, PLANES.pro];

export function esPlanPago(v: unknown): v is PlanPagoId {
  return v === "inicial" || v === "estudio" || v === "pro";
}

export const FUENTE_INGRESO = "licencia-contadores";

export type EstadoEstudio = "gratis" | "pendiente" | "activa" | "pausada" | "cancelada";

// El plan que rige hoy: sólo dentro del período cobrado. «activa» sola no alcanza: una suscripción
// autorizada cuyo débito nunca entra no puede dar el plan pago.
export function planVigente(e: { plan: PlanId; estado: EstadoEstudio; pagado_hasta: string | null }, ahora = Date.now()): PlanId {
  if (e.pagado_hasta && Date.parse(e.pagado_hasta) > ahora) return e.plan;
  return "gratis";
}

export function precioARS(n: number): string {
  return `$${n.toLocaleString("es-AR")}`;
}
