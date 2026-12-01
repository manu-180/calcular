import "server-only";
import { servicio } from "@/lib/supabase/servicio";
import { remitente, sendSingleConReintentos } from "@/lib/email";
import { asentarUnaVez, marcaPago } from "@/lib/mp-webhook";
import { urlConfirmar } from "@/lib/auth/mails";
import { LIQUIDADOR } from "@/data/liquidador-casas";
import { liquidacionFinal, liquidarMes, type Empleada, type LiquidacionFinal, type MotivoEgreso, type ReciboMes } from "@/lib/liquidador/motor";
import { notaCobro } from "@/lib/liquidador/cobros";
import { pdfLiquidacionFinal, pdfRecibo, type Partes } from "@/lib/liquidador/pdf";
import { mailAvisoAportes, mailLiquidacionFinal, mailRecibo } from "@/lib/liquidador/mails";
import { ESTADO_CUENTA, cobrosDe, leerCobro, leerSuscripcion, pagoAprobadoDe, userIdDeReferencia, type Preapproval } from "@/lib/liquidador/mp";

export type FilaCuenta = {
  user_id: string;
  email: string;
  nombre: string | null;
  cuit: string | null;
  sub_estado: "prueba" | "pendiente" | "activa" | "pausada" | "cancelada";
  mp_preapproval_id: string | null;
  sub_monto: number | null;
  created_at: string;
};

export type FilaEmpleada = {
  id: string;
  user_id: string;
  nombre: string;
  cuil: string | null;
  categoria_id: string;
  modalidad: "con-retiro" | "sin-retiro";
  horas_semanales: number;
  zona_desfavorable: boolean;
  condicion: Empleada["condicion"];
  fecha_ingreso: string;
  fecha_egreso: string | null;
  motivo_egreso: MotivoEgreso | null;
  sueldo_pactado: number | null;
  baja_at: string | null;
  created_at: string;
};

export type FilaRecibo = {
  id: string;
  empleada_id: string;
  user_id: string;
  periodo: string;
  tipo: "mensual" | "final";
  total: number;
  datos: ReciboMes | LiquidacionFinal;
  gratis: boolean;
  enviado_at: string | null;
  aviso_aportes_at: string | null;
  created_at: string;
};

export const COLS_EMPLEADA =
  "id,user_id,nombre,cuil,categoria_id,modalidad,horas_semanales,zona_desfavorable,condicion,fecha_ingreso,fecha_egreso,motivo_egreso,sueldo_pactado,baja_at,created_at";

export function aEmpleada(f: FilaEmpleada): Empleada {
  return {
    nombre: f.nombre,
    categoriaId: f.categoria_id,
    modalidad: f.modalidad,
    horasSemanales: Number(f.horas_semanales),
    zonaDesfavorable: f.zona_desfavorable,
    condicion: f.condicion,
    fechaIngreso: f.fecha_ingreso,
    sueldoPactado: f.sueldo_pactado === null ? null : Number(f.sueldo_pactado),
  };
}

const partesDe = (c: FilaCuenta, e: FilaEmpleada): Partes => ({
  empleador: c.nombre || c.email,
  cuit: c.cuit,
  trabajadora: e.nombre,
  cuil: e.cuil,
  fechaIngreso: e.fecha_ingreso,
});

const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");
const archivo = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();

export const tienePlanActivo = (c: Pick<FilaCuenta, "sub_estado">) => c.sub_estado === "activa";

/**
 * Link mágico al panel. Para un mail sin usuario, generateLink('magiclink') lo crea en silencio: es el alta
 * sin clave que quiere el liquidador (en /login se chequea antes justamente para que no pase).
 */
export async function enlacePanel(email: string): Promise<{ url: string; userId: string } | null> {
  const { data, error } = await servicio().auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data.properties?.hashed_token || !data.user) {
    console.error("[liquidador] generateLink:", error?.code ?? error?.message ?? "sin token");
    return null;
  }
  const tipo = data.properties.verification_type === "signup" ? "signup" : "magiclink";
  return { url: await urlConfirmar(data.properties.hashed_token, tipo, LIQUIDADOR.rutaPanel), userId: data.user.id };
}

/** El enlace de un mail que sale desde el cron, sin pedido HTTP del que sacar el sitio. */
async function enlaceDesdeCron(email: string): Promise<string> {
  const { data } = await servicio().auth.admin.generateLink({ type: "magiclink", email });
  const t = data?.properties?.hashed_token;
  if (!t) return `https://calcular.ar/login?next=${encodeURIComponent(LIQUIDADOR.rutaPanel)}`;
  const u = new URL("/auth/confirmar", "https://calcular.ar");
  u.searchParams.set("token_hash", t);
  u.searchParams.set("type", data?.properties?.verification_type === "signup" ? "signup" : "magiclink");
  u.searchParams.set("next", LIQUIDADOR.rutaPanel);
  return u.toString();
}

export async function cuentaDe(userId: string): Promise<FilaCuenta | null> {
  const { data, error } = await servicio().from("ca_liq_cuentas").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`ca_liq_cuentas: ${error.message}`);
  return data as FilaCuenta | null;
}

/**
 * Liquida, guarda y manda por mail el recibo de un período. Idempotente por (empleada, período): si ya
 * existe y salió, no lo repite. Devuelve null si no hay escala para ese período.
 */
export async function emitirRecibo(o: {
  cuenta: FilaCuenta;
  empleada: FilaEmpleada;
  periodo: string;
  gratis: boolean;
  enlace?: string;
}): Promise<{ recibo: ReciboMes; fila: FilaRecibo; enviado: boolean } | null> {
  const r = liquidarMes(aEmpleada(o.empleada), o.periodo);
  if (!r) return null;
  const s = servicio();
  const ins = await s
    .from("ca_liq_recibos")
    .upsert(
      { empleada_id: o.empleada.id, user_id: o.cuenta.user_id, periodo: o.periodo, tipo: "mensual", total: r.total, datos: r, gratis: o.gratis },
      { onConflict: "empleada_id,periodo,tipo", ignoreDuplicates: true },
    )
    .select("*");
  if (ins.error) throw new Error(`ca_liq_recibos: ${ins.error.message}`);
  let fila = (ins.data?.[0] as FilaRecibo | undefined) ?? null;
  if (!fila) {
    const ya = await s.from("ca_liq_recibos").select("*").eq("empleada_id", o.empleada.id).eq("periodo", o.periodo).eq("tipo", "mensual").single();
    if (ya.error) throw new Error(`ca_liq_recibos: ${ya.error.message}`);
    fila = ya.data as FilaRecibo;
    if (fila.enviado_at) return { recibo: fila.datos as ReciboMes, fila, enviado: false };
  }
  const recibo = fila.datos as ReciboMes;
  const enlace = o.enlace ?? (await enlaceDesdeCron(o.cuenta.email));
  const pdf = await pdfRecibo(recibo, partesDe(o.cuenta, o.empleada));
  const m = mailRecibo({ trabajadora: o.empleada.nombre, recibo, enlace, gratis: o.gratis });
  const enviado = await sendSingleConReintentos({
    from: remitente("ar"),
    to: [o.cuenta.email],
    subject: m.asunto,
    html: m.html,
    text: m.texto,
    attachments: [{ filename: `recibo-${o.periodo}-${archivo(o.empleada.nombre)}.pdf`, content: b64(pdf) }],
  });
  if (enviado) await s.from("ca_liq_recibos").update({ enviado_at: new Date().toISOString() }).eq("id", fila.id);
  else console.error("[liquidador] no salió el mail del recibo", fila.id);
  return { recibo, fila, enviado };
}

export async function emitirLiquidacionFinal(o: { cuenta: FilaCuenta; empleada: FilaEmpleada; egreso: string; motivo: MotivoEgreso }) {
  const lf = liquidacionFinal(aEmpleada(o.empleada), o.egreso, o.motivo);
  if (!lf) return null;
  const s = servicio();
  const up = await s
    .from("ca_liq_recibos")
    .upsert(
      { empleada_id: o.empleada.id, user_id: o.cuenta.user_id, periodo: o.egreso.slice(0, 7), tipo: "final", total: lf.total, datos: lf, gratis: false },
      { onConflict: "empleada_id,periodo,tipo" },
    )
    .select("id")
    .single();
  if (up.error) throw new Error(`ca_liq_recibos final: ${up.error.message}`);
  await s
    .from("ca_liq_empleadas")
    .update({ fecha_egreso: o.egreso, motivo_egreso: o.motivo, updated_at: new Date().toISOString() })
    .eq("id", o.empleada.id);
  const pdf = await pdfLiquidacionFinal(lf, partesDe(o.cuenta, o.empleada));
  const m = mailLiquidacionFinal({ trabajadora: o.empleada.nombre, lf, enlace: `https://calcular.ar${LIQUIDADOR.rutaPanel}` });
  const enviado = await sendSingleConReintentos({
    from: remitente("ar"),
    to: [o.cuenta.email],
    subject: m.asunto,
    html: m.html,
    text: m.texto,
    attachments: [{ filename: `liquidacion-final-${archivo(o.empleada.nombre)}.pdf`, content: b64(pdf) }],
  });
  if (enviado) await s.from("ca_liq_recibos").update({ enviado_at: new Date().toISOString() }).eq("id", up.data.id);
  return { lf, id: up.data.id as string, enviado };
}

export async function avisarAportes(o: { cuenta: FilaCuenta; empleada: FilaEmpleada; fila: FilaRecibo }): Promise<boolean> {
  const recibo = o.fila.datos as ReciboMes;
  const m = mailAvisoAportes({ trabajadora: o.empleada.nombre, recibo, enlace: `https://calcular.ar${LIQUIDADOR.rutaPanel}` });
  const ok = await sendSingleConReintentos({ from: remitente("ar"), to: [o.cuenta.email], subject: m.asunto, html: m.html, text: m.texto });
  if (ok) await servicio().from("ca_liq_recibos").update({ aviso_aportes_at: new Date().toISOString() }).eq("id", o.fila.id);
  return ok;
}

// ─── Cobros ─────────────────────────────────────────────────────────────────

/**
 * Trae la suscripción de MP, actualiza el estado de la cuenta y asienta cada cobro aprobado una sola vez:
 * en ca_liq_cobros (pk = pago) y en revenue_events con `source='liquidador-casas'`, la marca `[mp:<pago>]`
 * (el índice único de venta por pago impide el doble asiento) y `[sub:<id>]`, que el panel de ingresos usa
 * para el MRR. Lo llaman el webhook y el cron.
 */
export async function conciliarSuscripcion(preapprovalId: string, previa?: Preapproval): Promise<{ estado: string; nuevos: number } | null> {
  const pre = previa ?? (await leerSuscripcion(preapprovalId));
  const userId = userIdDeReferencia(pre.external_reference);
  if (!userId) return null;
  const s = servicio();
  const estado = ESTADO_CUENTA[pre.status] ?? "pendiente";
  await s
    .from("ca_liq_cuentas")
    .update({
      mp_preapproval_id: pre.id,
      sub_estado: estado,
      sub_monto: pre.auto_recurring?.transaction_amount ?? null,
      sub_actualizado_at: new Date().toISOString(),
      ...(estado === "activa" ? { sub_desde: new Date().toISOString() } : {}),
    })
    .eq("user_id", userId)
    .or(`mp_preapproval_id.is.null,mp_preapproval_id.eq.${pre.id}`);

  const url = process.env.SUPABASE_URL;
  const rol = process.env.SUPABASE_SERVICE_ROLE_KEY;
  let nuevos = 0;
  for (const c of await cobrosDe(pre.id)) {
    const pago = pagoAprobadoDe(c);
    if (!pago) continue;
    const ins = await s
      .from("ca_liq_cobros")
      .upsert(
        { mp_pago_id: pago, user_id: userId, preapproval_id: pre.id, monto: c.transaction_amount, estado: "aprobado", pagado_at: c.last_modified ?? c.date_created ?? null },
        { onConflict: "mp_pago_id", ignoreDuplicates: true },
      )
      .select("mp_pago_id");
    if (ins.error) throw new Error(`ca_liq_cobros: ${ins.error.message}`);
    if (!url || !rol) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY no configurados");
    const r = await asentarUnaVez({ fetch, supabaseUrl: url, serviceRole: rol }, marcaPago(pago), {
      project_slug: "calcular-ar",
      source: LIQUIDADOR.slug,
      amount: c.transaction_amount,
      currency: c.currency_id ?? "ARS",
      note: notaCobro(pago, pre.id, userId),
    });
    if (!r.duplicado) nuevos++;
  }
  return { estado, nuevos };
}

/**
 * Aviso de MP de tipo `subscription_*`. No se confía en el cuerpo: se vuelve a leer de MP con nuestro token y
 * se concilia. Una suscripción que no es del liquidador (otra referencia) se ignora.
 */
export async function avisoDeSuscripcion(tipo: string, id: string): Promise<{ estado: string; nuevos: number } | null> {
  if (!/^[0-9A-Za-z_-]{1,64}$/.test(id)) return null;
  if (tipo === "subscription_preapproval") return conciliarSuscripcion(id);
  if (tipo === "subscription_authorized_payment") {
    const c = await leerCobro(id);
    return c.preapproval_id ? conciliarSuscripcion(c.preapproval_id) : null;
  }
  return null;
}
