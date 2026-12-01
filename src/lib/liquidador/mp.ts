import "server-only";

// Suscripción sin plan asociado y con pago pendiente (POST /preapproval con status "pending"): MP devuelve un
// init_point donde la persona elige el medio de pago. Doc vigente consultada el 1/12/2026:
// mercadopago.com.ar/developers/es/docs/subscriptions/integration-configuration/subscription-no-associated-plan/pending-payments
// Cada cobro mensual es un authorized_payment (GET /authorized_payments/{id}); la lista sale de
// GET /authorized_payments/search?preapproval_id=. El cron concilia todos los días, así un aviso de MP
// perdido no deja un cobro sin asentar.

import type { PagoAutorizado, Preapproval } from "@/lib/liquidador/cobros";

export { ESTADO_CUENTA, pagoAprobadoDe, userIdDeReferencia, type PagoAutorizado, type Preapproval } from "@/lib/liquidador/cobros";

const MP_API = "https://api.mercadopago.com";

function token(): string {
  const t = process.env.MP_ACCESS_TOKEN;
  if (!t) throw new Error("MP_ACCESS_TOKEN no configurado");
  return t;
}

async function mp<T>(ruta: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${MP_API}${ruta}`, {
    ...init,
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const detalle = await res.text().catch(() => "");
    throw new Error(`MP ${init?.method ?? "GET"} ${ruta.split("?")[0]} ${res.status}: ${detalle.slice(0, 300)}`);
  }
  return (await res.json()) as T;
}

export async function crearSuscripcion(p: { userId: string; email: string; monto: number; volverA: string; motivo: string }): Promise<Preapproval> {
  return mp<Preapproval>("/preapproval", {
    method: "POST",
    body: JSON.stringify({
      reason: p.motivo,
      external_reference: `liquidador-casas:${p.userId}`,
      payer_email: p.email,
      auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: p.monto, currency_id: "ARS" },
      back_url: p.volverA,
      status: "pending",
    }),
  });
}

export const leerSuscripcion = (id: string) => mp<Preapproval>(`/preapproval/${encodeURIComponent(id)}`);

export const cancelarSuscripcion = (id: string) =>
  mp<Preapproval>(`/preapproval/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) });

// Los filtros de búsqueda de MP no son confiables (1/12/2026: /preapproval/search?external_reference=X devolvió
// también suscripciones de otros productos de la cuenta). Se vuelve a filtrar acá: un cobro ajeno asentado
// como del liquidador inflaría sus ingresos.
export async function buscarSuscripcionesDe(userId: string): Promise<Preapproval[]> {
  const ref = `liquidador-casas:${userId}`;
  const r = await mp<{ results?: (Preapproval & { date_created?: string })[] }>(`/preapproval/search?external_reference=${encodeURIComponent(ref)}`);
  return (r.results ?? [])
    .filter((p) => p.external_reference === ref)
    .sort((a, b) => (b.date_created ?? "").localeCompare(a.date_created ?? ""));
}

export async function cobrosDe(preapprovalId: string): Promise<PagoAutorizado[]> {
  const r = await mp<{ results?: PagoAutorizado[] }>(`/authorized_payments/search?preapproval_id=${encodeURIComponent(preapprovalId)}&sort=date_created:desc`);
  return (r.results ?? []).filter((c) => c.preapproval_id === preapprovalId);
}

export const leerCobro = (id: string) => mp<PagoAutorizado>(`/authorized_payments/${encodeURIComponent(id)}`);

