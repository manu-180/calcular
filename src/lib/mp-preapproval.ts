import "server-only";

// Suscripciones de MercadoPago sin plan asociado (POST /preapproval con status pending: la persona
// elige el medio en el init_point). Doc leída el 1/12/2026: los webhooks de suscripción no se
// configuran en «Tus integraciones» y la firma x-signature no está confirmada para subscription_*.
// Por eso NADA se decide con el cuerpo de una notificación: se re-lee el recurso con el token.

const MP_API = "https://api.mercadopago.com";

function token(): string {
  const t = process.env.MP_ACCESS_TOKEN;
  if (!t) throw new Error("MP_ACCESS_TOKEN no configurado");
  return t;
}

async function mp<T>(ruta: string, init?: RequestInit): Promise<T | null> {
  const res = await fetch(`${MP_API}${ruta}`, {
    ...init,
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`MP ${init?.method ?? "GET"} ${ruta.split("?")[0]} ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
  return (await res.json()) as T;
}

export type Preapproval = {
  id: string;
  status: "pending" | "authorized" | "paused" | "cancelled" | string;
  external_reference?: string;
  payer_email?: string;
  reason?: string;
  init_point?: string;
  next_payment_date?: string;
  auto_recurring?: { transaction_amount?: number; currency_id?: string; frequency?: number; frequency_type?: string };
};

export type PagoAutorizado = {
  id: number | string;
  preapproval_id: string;
  status: string;
  transaction_amount: number | string;
  currency_id?: string;
  debit_date?: string;
  date_created?: string;
  payment?: { id?: number | string; status?: string; status_detail?: string };
};

export async function crearPreapproval(p: {
  motivo: string;
  referencia: string;
  email: string;
  monto: number;
  volverA: string;
}): Promise<Preapproval> {
  const r = await mp<Preapproval>("/preapproval", {
    method: "POST",
    body: JSON.stringify({
      reason: p.motivo,
      external_reference: p.referencia,
      payer_email: p.email,
      auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: p.monto, currency_id: "ARS" },
      back_url: p.volverA,
      status: "pending",
    }),
  });
  if (!r?.init_point) throw new Error("MP no devolvió init_point para la suscripción");
  return r;
}

export function leerPreapproval(id: string): Promise<Preapproval | null> {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) return Promise.resolve(null);
  return mp<Preapproval>(`/preapproval/${encodeURIComponent(id)}`);
}

export async function buscarPreapprovals(referencia: string): Promise<Preapproval[]> {
  const r = await mp<{ results?: Preapproval[] }>(`/preapproval/search?external_reference=${encodeURIComponent(referencia)}&limit=20`);
  return r?.results ?? [];
}

export function cancelarPreapproval(id: string): Promise<Preapproval | null> {
  return mp<Preapproval>(`/preapproval/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) });
}

export function leerPagoAutorizado(id: string): Promise<PagoAutorizado | null> {
  if (!/^\d{1,20}$/.test(id)) return Promise.resolve(null);
  return mp<PagoAutorizado>(`/authorized_payments/${encodeURIComponent(id)}`);
}

export async function pagosDeSuscripcion(preapprovalId: string): Promise<PagoAutorizado[]> {
  const r = await mp<{ results?: PagoAutorizado[] }>(
    `/authorized_payments/search?preapproval_id=${encodeURIComponent(preapprovalId)}`,
  );
  return r?.results ?? [];
}

// Cobrado de verdad: el pago real del débito quedó aprobado. «processed» solo no alcanza.
export function pagoCobrado(p: PagoAutorizado): boolean {
  return p.payment?.status === "approved";
}
