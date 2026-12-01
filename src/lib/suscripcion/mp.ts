// Preapproval de MercadoPago (suscripciones sin plan, con pago pendiente): verificado contra la doc
// vigente y contra la API real el 1/12/2026. POST /preapproval con status «pending» devuelve un
// init_point donde la persona paga con su cuenta de MP o con tarjeta sin cuenta. Cada cobro es una
// «factura» (authorized_payment) que trae adentro el pago real.

const MP_API = "https://api.mercadopago.com";

function token(): string {
  const t = process.env.MP_ACCESS_TOKEN;
  if (!t) throw new Error("MP_ACCESS_TOKEN no configurado");
  return t;
}

async function mp<T>(metodo: "GET" | "POST" | "PUT", ruta: string, cuerpo?: unknown): Promise<T> {
  const res = await fetch(`${MP_API}${ruta}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const detalle = await res.text().catch(() => "");
    throw new Error(`MP ${metodo} ${ruta.split("?")[0]} ${res.status}: ${detalle.slice(0, 300)}`);
  }
  return (await res.json()) as T;
}

export type EstadoPreapproval = "pending" | "authorized" | "paused" | "cancelled";

export type Preapproval = {
  id: string;
  status: EstadoPreapproval | string;
  init_point?: string;
  external_reference?: string;
  next_payment_date?: string;
  auto_recurring?: { transaction_amount?: number; currency_id?: string; frequency?: number };
};

export type Factura = {
  id: number;
  preapproval_id: string;
  status?: string;
  date_created?: string;
  debit_date?: string;
  transaction_amount?: number | string;
  currency_id?: string;
  retry_attempt?: number;
  payment?: { id?: number; status?: string; status_detail?: string };
};

export function crearPreapproval(p: {
  motivo: string;
  referencia: string;
  email: string;
  monto: number;
  meses: 1 | 12;
  volver: string;
}): Promise<Preapproval> {
  return mp<Preapproval>("POST", "/preapproval", {
    reason: p.motivo,
    external_reference: p.referencia,
    payer_email: p.email,
    auto_recurring: { frequency: p.meses, frequency_type: "months", transaction_amount: p.monto, currency_id: "ARS" },
    back_url: p.volver,
    status: "pending",
  });
}

export function obtenerPreapproval(id: string): Promise<Preapproval> {
  return mp<Preapproval>("GET", `/preapproval/${encodeURIComponent(id)}`);
}

export function cancelarPreapproval(id: string): Promise<Preapproval> {
  return mp<Preapproval>("PUT", `/preapproval/${encodeURIComponent(id)}`, { status: "cancelled" });
}

// La búsqueda no acepta `limit` (con 50 o 100 responde 400 «Invalid value for limit», probado el
// 1/12/2026): devuelve de a 12 y se pagina con `offset`. 25 páginas son 300 cobros, sobra.
export async function facturasDe(preapprovalId: string): Promise<Factura[]> {
  const todas: Factura[] = [];
  for (let pagina = 0; pagina < 25; pagina++) {
    const r = await mp<{ results?: Factura[]; paging?: { total?: number } }>(
      "GET",
      `/authorized_payments/search?preapproval_id=${encodeURIComponent(preapprovalId)}&offset=${todas.length}`,
    );
    const lote = Array.isArray(r.results) ? r.results : [];
    todas.push(...lote);
    if (lote.length === 0 || todas.length >= (r.paging?.total ?? 0)) break;
  }
  return todas;
}

export function obtenerFactura(id: string): Promise<Factura> {
  return mp<Factura>("GET", `/authorized_payments/${encodeURIComponent(id)}`);
}
