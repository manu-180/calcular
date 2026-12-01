// Piezas puras de la suscripción del liquidador: las usan mp.ts, servidor.ts y scripts/check_liquidador_casas.ts.

export type Preapproval = {
  id: string;
  status: "pending" | "authorized" | "paused" | "cancelled" | string;
  init_point?: string;
  external_reference?: string;
  payer_email?: string;
  auto_recurring?: { transaction_amount?: number; currency_id?: string };
  next_payment_date?: string;
};

export type PagoAutorizado = {
  id: number | string;
  preapproval_id: string;
  status: string;
  transaction_amount: number;
  currency_id?: string;
  date_created?: string;
  last_modified?: string;
  payment?: { id?: number | string; status?: string; status_detail?: string };
};

/** El id del pago real de MP de un cobro aprobado, o null si todavía no se cobró. */
export function pagoAprobadoDe(c: PagoAutorizado): string | null {
  const id = c.payment?.id;
  if (c.payment?.status !== "approved" || id === undefined || id === null) return null;
  const s = String(id);
  return /^\d+$/.test(s) ? s : null;
}

export function userIdDeReferencia(ref: string | undefined): string | null {
  const m = /^liquidador-casas:([0-9a-f-]{36})$/i.exec(ref ?? "");
  return m ? m[1].toLowerCase() : null;
}

export const ESTADO_CUENTA: Record<string, "pendiente" | "activa" | "pausada" | "cancelada"> = {
  pending: "pendiente",
  authorized: "activa",
  paused: "pausada",
  cancelled: "cancelada",
};

/** La nota del cobro en revenue_events: `[mp:<pago>]` la deduplica el índice único de venta por pago y
 *  `[sub:<id>]` la lee ca_panel_ingresos para el MRR. No cambiar el formato sin migrar las dos cosas. */
export function notaCobro(pago: string, preapprovalId: string, userId: string): string {
  return `Cobro mensual del liquidador de casas particulares [mp:${pago}] [sub:${preapprovalId}] · usuario ${userId}. Monto bruto, sin descontar comisión.`;
}
