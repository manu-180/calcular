import "server-only";
import { servicio, claveServicio } from "@/lib/supabase/servicio";
import { FROM, sendSingleConReintentos } from "@/lib/email";
import { asentarUnaVez, marcaPago } from "@/lib/mp-webhook";
import { formatARS } from "@/lib/formato";
import {
  DIAS_GRACIA,
  DIAS_PERIODO,
  PRECIO_MENSUAL,
  SOURCE,
  referenciaCobro,
  provincia,
  tipoCaso,
  whatsappInternacional,
} from "./catalogo";

const BASE = "https://calcular.ar";
const DIA = 86_400_000;

export type Pedido = {
  id: string;
  nombre: string;
  whatsapp: string;
  provincia: string;
  tipo_caso: string;
  monto: number | null;
  calculadora: string;
  token: string;
  creado: string;
};

export type Estudio = {
  id: string;
  nombre: string;
  responsable: string;
  matricula: string;
  colegio: string;
  provincia: string;
  email: string;
  whatsapp: string;
  estado: string;
  pagado_hasta: string | null;
  token: string;
};

const COLUMNAS_ESTUDIO = "id,nombre,responsable,matricula,colegio,provincia,email,whatsapp,estado,pagado_hasta,token";

export async function estudioDeLaProvincia(prov: string): Promise<Estudio | null> {
  const desde = new Date(Date.now() - DIAS_GRACIA * DIA).toISOString();
  const { data, error } = await servicio()
    .from("ca_abogados_estudios")
    .select(COLUMNAS_ESTUDIO)
    .eq("provincia", prov)
    .eq("estado", "activo")
    .gt("pagado_hasta", desde)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`estudio de ${prov}: ${error.message}`);
  return (data as Estudio | null) ?? null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function mailPedido(p: Pedido, e: Estudio, enGracia: boolean) {
  const prov = provincia(p.provincia)?.nombre ?? p.provincia;
  const tipo = tipoCaso(p.tipo_caso)?.nombre ?? p.tipo_caso;
  const wa = `https://wa.me/${whatsappInternacional(p.whatsapp)}?text=${encodeURIComponent(
    `Hola ${p.nombre}, te escribo del estudio ${e.nombre}. Pediste en calcular.ar que revisemos tu caso laboral.`,
  )}`;
  const tomar = `${BASE}/api/abogados/tomar?t=${p.token}`;
  const monto = p.monto ? formatARS(p.monto, 0) : "no lo calculó";
  const fila = (k: string, v: string) =>
    `<tr><td style="padding:6px 0;color:#71717a;font-size:13px;width:150px;">${k}</td><td style="padding:6px 0;color:#18181b;font-size:14px;font-weight:600;">${v}</td></tr>`;
  const aviso = enGracia
    ? `<p style="margin:20px 0 0;padding:12px 14px;border-radius:10px;background:#fffbeb;color:#92400e;font-size:13px;line-height:1.5;">Tu mes venció. Este pedido te llega igual porque estás en los ${DIAS_GRACIA} días de gracia. <a href="${BASE}/api/abogados/renovar?e=${e.token}" style="color:#92400e;font-weight:600;">Renová acá</a> para seguir recibiéndolos.</p>`
    : "";
  const html = `<!DOCTYPE html><html lang="es"><body style="margin:0;background:#f4f4f5;font-family:system-ui,-apple-system,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0;"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:14px;max-width:560px;width:100%;">
<tr><td style="padding:28px 32px 8px;">
<p style="margin:0;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#047857;font-weight:600;">Pedido de revisión · ${esc(prov)}</p>
<h1 style="margin:8px 0 0;font-size:21px;color:#18181b;">${esc(p.nombre)} quiere que revisen su caso</h1>
<p style="margin:8px 0 0;font-size:14px;color:#52525b;line-height:1.55;">Lo dejó en ${esc(p.calculadora)} de calcular.ar, con su consentimiento para que tu estudio lo contacte. Escribile hoy: los pedidos se enfrían rápido.</p>
</td></tr>
<tr><td style="padding:12px 32px;"><table width="100%" cellpadding="0" cellspacing="0">
${fila("Caso", esc(tipo))}${fila("Monto calculado", esc(monto))}${fila("WhatsApp", esc(p.whatsapp))}${fila("Provincia", esc(prov))}
</table></td></tr>
<tr><td style="padding:8px 32px 28px;">
<a href="${wa}" style="display:inline-block;background:#059669;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:999px;">Escribirle por WhatsApp</a>
<a href="${tomar}" style="display:inline-block;margin-left:8px;color:#047857;text-decoration:none;font-weight:600;font-size:14px;padding:12px 16px;">Lo tomo →</a>
${aviso}
<p style="margin:20px 0 0;font-size:12px;color:#a1a1aa;line-height:1.5;">El monto es una estimación de la calculadora con los datos que cargó la persona. calcular.ar no da asesoramiento jurídico ni cobra por caso: tu estudio paga una cuota fija mensual de publicidad. Los datos son para contactar a esta persona por su caso y no se pueden usar para otra cosa (Ley 25.326).</p>
</td></tr></table></td></tr></table></body></html>`;
  const texto = `${p.nombre} quiere que revisen su caso (${tipo}, ${prov}). Monto calculado: ${monto}. WhatsApp: ${p.whatsapp} (${wa}). Si lo tomás: ${tomar}`;
  return { html, texto, asunto: `Pedido de revisión: ${p.nombre} · ${tipo}` };
}

async function avisarAManuel(asunto: string, cuerpo: string, unaVezPorDia: boolean): Promise<void> {
  const db = servicio();
  if (unaVezPorDia) {
    const desde = new Date(Date.now() - DIA).toISOString();
    const { count } = await db.from("messages").select("id", { count: "exact", head: true }).eq("subject", asunto).gt("ts", desde);
    if ((count ?? 0) > 0) return;
  }
  await db.from("messages").insert({ sender: "claude", subject: asunto, body: cuerpo, requires_action: false });
}

export type Reparto = { estado: "nuevo" | "enviado" | "cobrado"; estudio: string | null };

/** Manda el pedido al estudio de su provincia. Sin estudio queda «nuevo» y se reparte solo cuando
 *  un estudio de esa provincia paga (activarEstudio). */
export async function repartir(p: Pedido): Promise<Reparto> {
  const e = await estudioDeLaProvincia(p.provincia);
  if (!e) {
    const prov = provincia(p.provincia)?.nombre ?? p.provincia;
    await avisarAManuel(
      "calcular.ar · pedidos de abogado sin estudio",
      `Entró un pedido de revisión laboral de ${prov} y no hay estudio adherido ahí. Queda guardado y se le manda solo al primer estudio de esa provincia que pague en calcular.ar/abogados. Pendientes: select provincia, count(*) from ca_abogados_pedidos where estado='nuevo' group by 1;`,
      true,
    ).catch(() => {});
    return { estado: "nuevo", estudio: null };
  }
  const enGracia = !e.pagado_hasta || new Date(e.pagado_hasta).getTime() < Date.now();
  const m = mailPedido(p, e, enGracia);
  const ok = await sendSingleConReintentos({ from: FROM, to: [e.email], subject: m.asunto, html: m.html, text: m.texto });
  if (!ok) throw new Error(`no pude mandar el pedido ${p.id} al estudio ${e.id}`);
  const estado = enGracia ? "enviado" : "cobrado";
  const { error } = await servicio()
    .from("ca_abogados_pedidos")
    .update({ estado, estudio_id: e.id, enviado_at: new Date().toISOString() })
    .eq("id", p.id)
    .eq("estado", "nuevo");
  if (error) throw new Error(`pedido ${p.id}: ${error.message}`);
  return { estado, estudio: e.id };
}

export type Cobro = { paymentId: string; estudioId: string; monto: number };

/** Pago aprobado de un estudio: asienta la plata una sola vez, extiende el mes, pasa a «cobrado» lo
 *  que le llegó en los días de gracia y le reparte lo que esperaba en su provincia. */
export async function activarEstudio(c: Cobro): Promise<{ duplicado: boolean }> {
  const db = servicio();
  const { data: e, error } = await db.from("ca_abogados_estudios").select(COLUMNAS_ESTUDIO).eq("id", c.estudioId).maybeSingle();
  if (error) throw new Error(`estudio ${c.estudioId}: ${error.message}`);
  if (!e) throw new Error(`pago ${c.paymentId} de un estudio que no existe (${c.estudioId})`);
  const est = e as Estudio;
  const prov = provincia(est.provincia)?.nombre ?? est.provincia;

  const url = process.env.SUPABASE_URL;
  const clave = claveServicio();
  if (!url || !clave) throw new Error("Faltan SUPABASE_URL / SUPABASE_SERVICE_KEY");
  const asiento = await asentarUnaVez({ fetch, supabaseUrl: url, serviceRole: clave }, marcaPago(c.paymentId), {
    project_slug: "calcular-ar",
    source: SOURCE,
    amount: c.monto,
    currency: "ARS",
    note: `Cuota mensual de ${est.nombre} (${prov}) ${marcaPago(c.paymentId)} [sub:abogado-${est.id}]. Cobrada por MercadoPago, monto bruto.`,
  });
  if (asiento.duplicado) return { duplicado: true };

  if (est.estado === "baja" || est.estado === "pausado") {
    await avisarAManuel(
      "calcular.ar · cobro de estudio dado de baja",
      `${est.nombre} (${prov}) pagó ${formatARS(c.monto, 0)} (pago MP ${c.paymentId}) estando en estado «${est.estado}». No lo reactivé: si corresponde, reactivalo o devolvele el pago desde MercadoPago.`,
      false,
    ).catch(() => {});
    return { duplicado: false };
  }

  const vencia = est.pagado_hasta ? new Date(est.pagado_hasta).getTime() : 0;
  // El precio del primer mes vale una sola vez: un estudio que ya estuvo activo y vuelve a pagar la
  // preferencia vieja de $15.000 recibe los días que ese monto cubre a precio de mes completo.
  const zona = provincia(est.provincia)?.zona ?? "b";
  const dias = vencia && c.monto < PRECIO_MENSUAL[zona] ? Math.floor((DIAS_PERIODO * c.monto) / PRECIO_MENSUAL[zona]) : DIAS_PERIODO;
  const nuevoHasta = new Date(Math.max(vencia, Date.now()) + dias * DIA).toISOString();
  const { error: errAct } = await db
    .from("ca_abogados_estudios")
    .update({ estado: "activo", pagado_hasta: nuevoHasta, precio_mensual: c.monto, aviso_vencimiento: null })
    .eq("id", est.id);
  if (errAct) {
    // El índice de un estudio por provincia lo frena si otro se activó antes: la plata ya está
    // asentada, así que hay que devolverla a mano.
    await avisarAManuel(
      "calcular.ar · cobro de estudio sin lugar",
      `${est.nombre} (${prov}) pagó ${formatARS(c.monto, 0)} (pago MP ${c.paymentId}) pero no se pudo activar: ${errAct.message}. Si la provincia ya tenía estudio, hay que devolverle el pago desde MercadoPago.`,
      false,
    ).catch(() => {});
    return { duplicado: false };
  }

  if (vencia) {
    await db
      .from("ca_abogados_pedidos")
      .update({ estado: "cobrado" })
      .eq("estudio_id", est.id)
      .in("estado", ["enviado", "aceptado"])
      .gte("enviado_at", new Date(vencia).toISOString());
  }

  const desde = new Date(Date.now() - 30 * DIA).toISOString();
  const { data: pendientes } = await db
    .from("ca_abogados_pedidos")
    .select("id,nombre,whatsapp,provincia,tipo_caso,monto,calculadora,token,creado")
    .eq("provincia", est.provincia)
    .eq("estado", "nuevo")
    .gt("creado", desde)
    .order("creado")
    .limit(50);
  for (const p of (pendientes ?? []) as Pedido[]) {
    await repartir(p).catch((err) => console.error("[abogados] reparto al activar:", err instanceof Error ? err.message : err));
  }

  if (!vencia) {
    await mailBienvenida({ ...est, pagado_hasta: nuevoHasta }, (pendientes ?? []).length).catch(() => {});
    // No hay una consulta automática de matrículas para todos los colegios: el alta queda trazada al
    // pago de MP y se avisa con la matrícula declarada para poder chequearla en el padrón del colegio.
    await avisarAManuel(
      "calcular.ar · estudio nuevo activo",
      `${est.nombre} (${prov}) pagó ${formatARS(c.monto, 0)} y ya recibe pedidos. Responsable: ${est.responsable}. Matrícula declarada: ${est.matricula} (${est.colegio}). Se puede verificar en el padrón público del colegio; si no está vigente, pasá el estudio a 'baja' en ca_abogados_estudios.`,
      false,
    ).catch(() => {});
  }
  return { duplicado: false };
}

async function mailBienvenida(e: Estudio, pendientes: number): Promise<void> {
  const prov = provincia(e.provincia)?.nombre ?? e.provincia;
  const hasta = new Date(e.pagado_hasta!).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "numeric", month: "long" });
  const extra = pendientes > 0 ? ` Ya te mandamos ${pendientes === 1 ? "el pedido que estaba esperando" : `los ${pendientes} pedidos que estaban esperando`} en ${prov}.` : "";
  await sendSingleConReintentos({
    from: FROM,
    to: [e.email],
    subject: `Listo: ${e.nombre} recibe los pedidos de ${prov}`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:540px;margin:auto;padding:24px;color:#18181b;"><h1 style="font-size:20px;">Tu estudio ya está activo en ${esc(prov)}</h1><p style="font-size:15px;line-height:1.6;color:#3f3f46;">Desde ahora, cada persona de ${esc(prov)} que pida que revisen su caso en calcular.ar te llega a este mail, con su WhatsApp y el monto que calculó.${extra}</p><p style="font-size:15px;line-height:1.6;color:#3f3f46;">Tu mes está pago hasta el ${hasta}. Unos días antes te mandamos el link para renovar; si no renovás, dejás de recibir pedidos y no se cobra nada más.</p><p style="font-size:13px;color:#71717a;">Para cambiar el mail, pausar o darte de baja, respondé este correo.</p></div>`,
    text: `Tu estudio ya está activo en ${prov}. Mes pago hasta el ${hasta}.${extra}`,
  });
}

/** Unos días antes del vencimiento, el link para renovar. Lo llama el cron diario. */
export async function avisarVencimientos(): Promise<number> {
  const db = servicio();
  const hasta = new Date(Date.now() + 4 * DIA).toISOString();
  const { data } = await db
    .from("ca_abogados_estudios")
    .select(COLUMNAS_ESTUDIO)
    .eq("estado", "activo")
    .lt("pagado_hasta", hasta)
    .gt("pagado_hasta", new Date(Date.now() - DIAS_GRACIA * DIA).toISOString())
    .is("aviso_vencimiento", null);
  let n = 0;
  for (const e of (data ?? []) as Estudio[]) {
    const zona = provincia(e.provincia)?.zona ?? "b";
    const ok = await sendSingleConReintentos({
      from: FROM,
      to: [e.email],
      subject: `${e.nombre}: tu mes en calcular.ar está por vencer`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:540px;margin:auto;padding:24px;color:#18181b;"><h1 style="font-size:20px;">Renová para seguir recibiendo pedidos</h1><p style="font-size:15px;line-height:1.6;color:#3f3f46;">El mes de ${esc(e.nombre)} vence en pocos días. El mes siguiente es de ${formatARS(PRECIO_MENSUAL[zona], 0)}, fijo, lleguen los pedidos que lleguen.</p><p><a href="${BASE}/api/abogados/renovar?e=${e.token}" style="display:inline-block;background:#059669;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:999px;">Renovar un mes</a></p><p style="font-size:13px;color:#71717a;">Si no renovás no pasa nada: dejás de recibir pedidos y la provincia queda libre para otro estudio.</p></div>`,
      text: `Tu mes en calcular.ar vence en pocos días. Renovar: ${BASE}/api/abogados/renovar?e=${e.token}`,
    });
    if (ok) {
      await db.from("ca_abogados_estudios").update({ aviso_vencimiento: new Date().toISOString() }).eq("id", e.id);
      n++;
    }
  }
  // Pedidos que nunca encontraron estudio: a los 180 días se descartan y se borran sus datos.
  await db
    .from("ca_abogados_pedidos")
    .update({ estado: "descartado", nombre: "borrado", whatsapp: "00000000" })
    .eq("estado", "nuevo")
    .lt("creado", new Date(Date.now() - 180 * DIA).toISOString());
  return n;
}

export async function crearCobro(e: { id: string; email: string; nombre: string; provincia: string }, precio: number): Promise<string> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN no configurado");
  const prov = provincia(e.provincia)?.nombre ?? e.provincia;
  const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      items: [{ title: `calcular.ar · Estudio laboralista de ${prov} (30 días)`, quantity: 1, unit_price: precio, currency_id: "ARS" }],
      payer: { email: e.email },
      external_reference: referenciaCobro(e.id, precio),
      notification_url: `${BASE}/api/abogados/mp`,
      back_urls: {
        success: `${BASE}/abogados/listo?e=${e.id}`,
        pending: `${BASE}/abogados/listo?e=${e.id}&pendiente=1`,
        failure: `${BASE}/abogados?pago=fallo`,
      },
      auto_return: "approved",
      statement_descriptor: "CALCULAR",
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`MP preferencia ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  const pref = (await res.json()) as { init_point?: string };
  if (!pref.init_point) throw new Error("MP no devolvió init_point");
  return pref.init_point;
}
