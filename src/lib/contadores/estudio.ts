import "server-only";
import { anotarCobro } from "@/lib/facturas/servidor";
import { asentarUnaVez } from "@/lib/mp-webhook";
import { claveServicio, servicio } from "@/lib/supabase/servicio";
import { cancelarPreapproval, leerPreapproval, pagoCobrado, pagosDeSuscripcion, type Preapproval } from "@/lib/mp-preapproval";
import { FUENTE_INGRESO, PLANES, esPlanPago, type EstadoEstudio, type PlanId } from "./planes";

export type Estudio = {
  id: string;
  user_id: string;
  email: string;
  nombre: string | null;
  plan: PlanId;
  plan_pedido: PlanId | null;
  estado: EstadoEstudio;
  mp_preapproval_id: string | null;
  pagado_hasta: string | null;
  avisos: boolean;
};

const COLUMNAS = "id, user_id, email, nombre, plan, plan_pedido, estado, mp_preapproval_id, pagado_hasta, avisos";

export async function estudioDe(userId: string, email: string): Promise<Estudio> {
  const db = servicio();
  const { data, error } = await db.from("ca_estudios").select(COLUMNAS).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`ca_estudios: ${error.message}`);
  if (data) return data as Estudio;
  const { data: nuevo, error: e2 } = await db
    .from("ca_estudios")
    .upsert({ user_id: userId, email }, { onConflict: "user_id" })
    .select(COLUMNAS)
    .single();
  if (e2) throw new Error(`ca_estudios alta: ${e2.message}`);
  return nuevo as Estudio;
}

export async function marcarPedido(estudioId: string, plan: PlanId): Promise<void> {
  const { error } = await servicio().from("ca_estudios").update({ plan_pedido: plan, actualizado: new Date().toISOString() }).eq("id", estudioId);
  if (error) console.error("[contadores] plan_pedido:", error.message);
}

// external_reference de la suscripción: lo único que une el preapproval con el estudio y el plan.
export function referenciaSuscripcion(estudioId: string, plan: string): string {
  return `contadores:${estudioId}:${plan}`;
}

export function leerReferencia(ref: string | undefined): { estudioId: string; plan: PlanId } | null {
  const m = /^contadores:([0-9a-f-]{36}):(inicial|estudio|pro)$/.exec(ref ?? "");
  return m ? { estudioId: m[1], plan: m[2] as PlanId } : null;
}

function estadoDe(status: string): EstadoEstudio | null {
  if (status === "authorized") return "activa";
  if (status === "paused") return "pausada";
  if (status === "cancelled") return "cancelada";
  if (status === "pending") return "pendiente";
  return null;
}

const DIA = 86_400_000;

export type Sincronizacion = { estudioId: string; estado: EstadoEstudio; cobrosNuevos: number } | null;

// Única puerta para cambiar el estado de una suscripción: la usan la vuelta de MP, el webhook y el cron.
// Todo sale de releer MP con el token; el pedido que la dispara no aporta ningún dato.
export async function sincronizarSuscripcion(preapprovalId: string, previo?: Preapproval | null): Promise<Sincronizacion> {
  const pre = previo ?? (await leerPreapproval(preapprovalId));
  if (!pre) return null;
  const ref = leerReferencia(pre.external_reference);
  if (!ref || !esPlanPago(ref.plan)) return null;
  const estado = estadoDe(pre.status);
  if (!estado) return null;

  const db = servicio();
  const { data: est } = await db.from("ca_estudios").select(COLUMNAS).eq("id", ref.estudioId).maybeSingle();
  if (!est) return null;
  const estudio = est as Estudio;
  // Una suscripción vieja (ya reemplazada) no pisa el estado de la vigente, pero sus cobros sí se asientan.
  const vieja = !!estudio.mp_preapproval_id && estudio.mp_preapproval_id !== pre.id && estado !== "activa" && estado !== "pendiente";

  const pagos = (await pagosDeSuscripcion(pre.id)).filter(pagoCobrado);
  let cobrosNuevos = 0;
  let ultimoCobro = 0;
  const url = process.env.SUPABASE_URL;
  const clave = claveServicio();
  for (const p of pagos) {
    const monto = Number(p.transaction_amount);
    if (!Number.isFinite(monto) || monto <= 0) continue;
    const cuando = Date.parse(p.debit_date ?? p.date_created ?? "");
    if (Number.isFinite(cuando)) ultimoCobro = Math.max(ultimoCobro, cuando);
    if (!url || !clave) continue;
    const marca = `[mpsub-pago:${p.id}]`;
    const r = await asentarUnaVez({ fetch, supabaseUrl: url, serviceRole: clave }, marca, {
      project_slug: "calcular-ar",
      source: FUENTE_INGRESO,
      amount: monto,
      currency: p.currency_id ?? "ARS",
      note: `[sub:${pre.id}] ${marca} Plan Contadores ${PLANES[ref.plan].nombre} · estudio ${estudio.id}. Cobro mensual de MercadoPago, monto bruto.`,
    });
    if (!r.duplicado) cobrosNuevos++;
    if ((p.currency_id ?? "ARS") === "ARS") {
      await anotarCobro({
        referencia: `mpsub-${p.id}`,
        estudioId: estudio.id,
        importe: monto,
        pagadoAt: new Date(Number.isFinite(cuando) ? cuando : Date.now()).toISOString(),
        concepto: `Plan Contadores ${PLANES[ref.plan].nombre} de calcular.ar`,
      });
    }
  }

  if (vieja) return { estudioId: estudio.id, estado: estudio.estado, cobrosNuevos };
  // El plan rige sólo por período cobrado. «authorized» sin cobro todavía (MP tarda minutos en debitar)
  // da 48 h de gracia, una sola vez por estudio: si el débito no entra, vuelve solo a gratis.
  let pagadoHasta = ultimoCobro ? new Date(ultimoCobro + 35 * DIA).toISOString() : estudio.pagado_hasta;
  if (!pagadoHasta && estado === "activa") pagadoHasta = new Date(Date.now() + 2 * DIA).toISOString();
  const cambios: Record<string, unknown> = { actualizado: new Date().toISOString(), pagado_hasta: pagadoHasta };
  if (estado === "pendiente") {
    // Un cambio de plan a medio pagar no le saca al estudio el plan que ya tiene.
    cambios.plan_pedido = ref.plan;
    if (estudio.estado !== "activa") cambios.estado = "pendiente";
  } else if (estado === "activa") {
    Object.assign(cambios, { estado, plan: ref.plan, plan_pedido: null, mp_preapproval_id: pre.id });
    const anterior = estudio.mp_preapproval_id;
    if (anterior && anterior !== pre.id) {
      await cancelarPreapproval(anterior).catch((e) => console.error("[contadores] no pude cancelar la suscripción anterior", anterior, e instanceof Error ? e.message : e));
    }
  } else {
    cambios.estado = estado;
  }
  const { error } = await db.from("ca_estudios").update(cambios).eq("id", estudio.id);
  if (error) throw new Error(`ca_estudios update: ${error.message}`);
  return { estudioId: estudio.id, estado, cobrosNuevos };
}
