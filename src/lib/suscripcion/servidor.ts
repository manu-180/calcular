import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { novedadReciente } from "@/lib/compra/aviso-escala";
import { FROM, sendSingleConReintentos } from "@/lib/email";
import { hoyAR } from "@/lib/hoy";
import { asentarUnaVez, enmascararEmail, idsConLaMarca, type DepsVenta } from "@/lib/mp-webhook";
import type { ProductoSlug } from "@/lib/mp";
import { claveServicio, servicio } from "@/lib/supabase/servicio";
import { FUENTE, ofertaDe, type Plan } from "./catalogo";
import { cancelarPreapproval, facturasDe, obtenerPreapproval, type Factura, type Preapproval } from "./mp";
import { mailBienvenida, mailNuevaEscala, mailPagoRechazado, type DatosMail } from "./emails";
import { versionActual } from "./version";

const SITE = "https://calcular.ar";

export type EstadoSuscripcion = "iniciada" | "activa" | "pausada" | "pago_rechazado" | "cancelada";

export type Suscripcion = {
  id: string;
  mp_preapproval_id: string | null;
  producto: ProductoSlug;
  plan: Plan;
  email: string;
  monto: number;
  estado: EstadoSuscripcion;
  token: string;
  init_point: string | null;
  huella_enviada: string | null;
  factura_rechazo_avisada: string | null;
  activada_at: string | null;
  cancelada_at: string | null;
  proximo_cobro_at: string | null;
  creada_at: string;
};

const tope = () => AbortSignal.timeout(5000);

export function nuevoToken(): string {
  return randomBytes(24).toString("base64url");
}

export function tokenValido(sub: Pick<Suscripcion, "token">, t: string | null | undefined): boolean {
  const a = Buffer.from(sub.token);
  const b = Buffer.from(String(t ?? ""));
  return a.length === b.length && timingSafeEqual(a, b);
}

export const enlaces = (s: Pick<Suscripcion, "id" | "token">) => {
  const q = `s=${s.id}&t=${encodeURIComponent(s.token)}`;
  return {
    descarga: `${SITE}/api/suscripcion/descargar?${q}`,
    baja: `${SITE}/suscripcion/baja?${q}`,
    tarjeta: `${SITE}/api/suscripcion/tarjeta?${q}`,
    lista: `${SITE}/suscripcion/lista?${q}`,
  };
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function suscripcionPorId(id: string | null | undefined): Promise<Suscripcion | null> {
  if (!id || !UUID.test(id)) return null;
  const { data, error } = await servicio().from("ca_suscripciones").select("*").eq("id", id).abortSignal(tope()).maybeSingle();
  if (error) throw new Error(`ca_suscripciones: ${error.message}`);
  return (data as Suscripcion | null) ?? null;
}

export async function suscripcionPorPreapproval(mpId: string): Promise<Suscripcion | null> {
  const { data, error } = await servicio()
    .from("ca_suscripciones")
    .select("*")
    .eq("mp_preapproval_id", mpId)
    .abortSignal(tope())
    .maybeSingle();
  if (error) throw new Error(`ca_suscripciones: ${error.message}`);
  return (data as Suscripcion | null) ?? null;
}

/** El enlace del mail sirve mientras hay algo pagado: activa, en reintento de cobro, o dada de baja
 *  con el período que ya pagó todavía corriendo. */
export function puedeDescargar(s: Suscripcion, ahora = Date.now()): boolean {
  if (s.estado === "activa" || s.estado === "pago_rechazado") return true;
  if (s.estado === "cancelada" && s.activada_at && s.proximo_cobro_at) return Date.parse(s.proximo_cobro_at) > ahora;
  return false;
}

function depsVenta(): DepsVenta | null {
  const url = process.env.SUPABASE_URL;
  const clave = claveServicio();
  return url && clave ? { fetch, supabaseUrl: url, serviceRole: clave } : null;
}

function datosMail(s: Suscripcion): DatosMail | null {
  const o = ofertaDe(s.producto);
  const v = versionActual(s.producto);
  if (!o || !v) return null;
  const e = enlaces(s);
  return {
    nombre: o.nombre,
    titulo: o.producto.titulo,
    plan: s.plan,
    monto: Number(s.monto),
    ultimaEscala: v.ultimaEscala,
    urlDescarga: e.descarga,
    urlBaja: e.baja,
  };
}

async function mandar(s: Suscripcion, m: { asunto: string; html: string }, motivo: string): Promise<boolean> {
  if (!process.env.RESEND_API_KEY) return false;
  const e = enlaces(s);
  const ok = await sendSingleConReintentos({
    from: FROM,
    to: [s.email],
    subject: m.asunto,
    html: m.html,
    headers: { "List-Unsubscribe": `<${e.baja}>` },
  });
  if (!ok) console.error(`[suscripcion] mail de ${motivo} falló · ${enmascararEmail(s.email)} · ${s.id}`);
  return ok;
}

// «authorized» sólo dice que la persona aceptó el débito, no que pagó: sin ningún cobro aprobado la
// suscripción sigue «iniciada» y no da acceso, aunque el primer intento haya sido rechazado.
function estadoDesde(pre: Preapproval, rechazada: boolean, cobrada: boolean): EstadoSuscripcion {
  if (pre.status === "cancelled") return "cancelada";
  if (pre.status === "paused") return "pausada";
  if (pre.status === "authorized" && cobrada) return rechazada ? "pago_rechazado" : "activa";
  return "iniciada";
}

/** Hasta cuándo cubre el último cobro aprobado: un mes o un año desde ese cobro. */
export function pagadoHasta(ultimoCobro: string, plan: Plan): string {
  const d = new Date(ultimoCobro);
  d.setUTCMonth(d.getUTCMonth() + (plan === "anual" ? 12 : 1));
  return d.toISOString();
}

const fecha = (f: Factura) => Date.parse(f.date_created ?? f.debit_date ?? "") || 0;

async function asentarCobros(s: Suscripcion, facturas: Factura[]): Promise<void> {
  const deps = depsVenta();
  if (!deps || !s.mp_preapproval_id) return;
  const o = ofertaDe(s.producto);
  for (const f of facturas) {
    const pagoId = f.payment?.id;
    const st = f.payment?.status;
    if (!pagoId) continue;
    const monto = Number(f.transaction_amount ?? s.monto);
    const moneda = f.currency_id ?? "ARS";
    const sub = `[sub:${s.mp_preapproval_id}]`;
    if (st === "approved" || st === "refunded" || st === "charged_back") {
      // La venta se asienta también si después se devolvió: la devolución la descuenta.
      await asentarUnaVez(deps, `[mp:${pagoId}]`, {
        project_slug: "calcular-ar",
        source: FUENTE,
        amount: monto,
        currency: moneda,
        note:
          `Suscripción ${o?.nombre ?? s.producto} (${s.plan}) [mp:${pagoId}] ${sub} · producto ${s.producto}` +
          ` · comprador ${s.email}. Cobro recurrente de MercadoPago, monto bruto.`,
      });
    }
    if ((st === "refunded" || st === "charged_back") && (await idsConLaMarca(deps, `[mp:${pagoId}]`)).length) {
      await asentarUnaVez(deps, `[mp-devuelto:${pagoId}]`, {
        project_slug: "calcular-ar",
        source: FUENTE,
        amount: -Math.abs(monto),
        currency: moneda,
        note: `${st === "refunded" ? "Reembolso" : "Contracargo"} de la suscripción ${sub} [mp-devuelto:${pagoId}] · descuenta el pago ${pagoId}.`,
      });
    }
  }
}

/**
 * Trae de MP el estado y los cobros de una suscripción y deja la base, los ingresos y los mails al
 * día. Idempotente: la llaman la vuelta del checkout, el webhook y el cron, y cualquiera puede
 * llegar dos veces. Cada mail sale detrás de un update condicional, así que sale una sola vez.
 */
export async function reconciliar(s: Suscripcion): Promise<Suscripcion> {
  if (!s.mp_preapproval_id) return s;
  const db = servicio();
  const [pre, facturas] = await Promise.all([obtenerPreapproval(s.mp_preapproval_id), facturasDe(s.mp_preapproval_id)]);
  await asentarCobros(s, facturas);

  const orden = [...facturas].sort((a, b) => fecha(b) - fecha(a));
  const ultimaCobrada = orden.find((f) => f.payment?.status === "approved");
  const ultima = orden[0];
  const rechazada = !!ultima && ultima.payment?.status === "rejected";
  const estado = estadoDesde(pre, rechazada, !!ultimaCobrada);
  const ahora = new Date().toISOString();
  const ultimoCobro = ultimaCobrada ? (ultimaCobrada.date_created ?? ultimaCobrada.debit_date ?? ahora) : null;

  const cambios: Partial<Suscripcion> & Record<string, unknown> = {
    estado,
    actualizada_at: ahora,
    proximo_cobro_at: pre.next_payment_date ?? s.proximo_cobro_at,
  };
  if (ultimoCobro) cambios.ultimo_cobro_at = ultimoCobro;
  if (estado === "cancelada" && !s.cancelada_at) cambios.cancelada_at = ahora;
  // Dada de baja, el enlace vale lo que cubre el último cobro aprobado, no la fecha que diga MP.
  if (estado === "cancelada") cambios.proximo_cobro_at = ultimoCobro && s.activada_at ? pagadoHasta(ultimoCobro, s.plan) : null;
  await db.from("ca_suscripciones").update(cambios).eq("id", s.id).abortSignal(tope());
  let actual: Suscripcion = { ...s, ...(cambios as Partial<Suscripcion>) };

  if ((estado === "activa" || estado === "pago_rechazado") && !s.activada_at) {
    const version = versionActual(s.producto);
    const { data } = await db
      .from("ca_suscripciones")
      .update({ activada_at: ahora, huella_enviada: version?.huella ?? null })
      .eq("id", s.id)
      .is("activada_at", null)
      .select("id")
      .abortSignal(tope());
    if (data?.length) {
      actual = { ...actual, activada_at: ahora, huella_enviada: version?.huella ?? null };
      const d = datosMail(actual);
      if (d) await mandar(actual, mailBienvenida(d), "bienvenida");
    }
  }

  if (estado === "pago_rechazado" && ultima && String(ultima.id) !== s.factura_rechazo_avisada) {
    const { data } = await db
      .from("ca_suscripciones")
      .update({ factura_rechazo_avisada: String(ultima.id) })
      .eq("id", s.id)
      .or(`factura_rechazo_avisada.is.null,factura_rechazo_avisada.neq.${ultima.id}`)
      .select("id")
      .abortSignal(tope());
    const d = datosMail(actual);
    if (data?.length && d) await mandar(actual, mailPagoRechazado({ ...d, urlTarjeta: enlaces(actual).tarjeta }), "pago rechazado");
  }
  return actual;
}

/** Manda la planilla nueva a cada suscriptor activo cuya última versión recibida no es la de hoy. */
export async function enviarVersionesNuevas(): Promise<{ enviados: number; fallidos: number }> {
  const db = servicio();
  const { data, error } = await db
    .from("ca_suscripciones")
    .select("*")
    .in("estado", ["activa", "pago_rechazado"])
    .not("activada_at", "is", null)
    .limit(2000)
    .abortSignal(AbortSignal.timeout(10_000));
  if (error) throw new Error(`ca_suscripciones: ${error.message}`);
  let enviados = 0;
  let fallidos = 0;
  for (const s of (data ?? []) as Suscripcion[]) {
    const v = versionActual(s.producto);
    if (!v || v.huella === s.huella_enviada) continue;
    let q = db.from("ca_suscripciones").update({ huella_enviada: v.huella }).eq("id", s.id);
    q = s.huella_enviada === null ? q.is("huella_enviada", null) : q.eq("huella_enviada", s.huella_enviada);
    const { data: tomada } = await q.select("id").abortSignal(tope());
    if (!tomada?.length) continue;
    const d = datosMail(s);
    const cambio = novedadReciente(s.producto, hoyAR());
    if (d && (await mandar(s, mailNuevaEscala(d, cambio?.tipo === "correccion" ? cambio.detalle : null), "escala nueva"))) enviados++;
    else {
      fallidos++;
      await db.from("ca_suscripciones").update({ huella_enviada: s.huella_enviada }).eq("id", s.id).abortSignal(tope());
    }
  }
  return { enviados, fallidos };
}

export async function darDeBaja(s: Suscripcion): Promise<Suscripcion> {
  if (s.mp_preapproval_id && s.estado !== "cancelada") {
    try {
      await cancelarPreapproval(s.mp_preapproval_id);
    } catch (e) {
      // Una preapproval que nunca se autorizó o que MP ya canceló tira error al cancelarla de nuevo:
      // lo que manda es el estado que MP devuelve después.
      console.warn("[suscripcion] cancelar en MP:", e instanceof Error ? e.message : e);
    }
    return reconciliar(s);
  }
  return s;
}
