import { NextResponse, type NextRequest } from "next/server";
import { cronAutorizado } from "@/lib/cron";
import { FROM, sendBatch } from "@/lib/email";
import { emitirPendientes } from "@/lib/facturas/servidor";
import { referenciaSuscripcion, sincronizarSuscripcion } from "@/lib/contadores/estudio";
import { CONVENIOS, ultimoMes, type ConvenioId } from "@/lib/contadores/escalas";
import { hoyAR } from "@/lib/hoy";
import { buscarPreapprovals } from "@/lib/mp-preapproval";
import { correccionReciente } from "@/lib/novedades";
import { servicio } from "@/lib/supabase/servicio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Diario. 1) Reconcilia cada suscripción con MP: es la garantía de que un cobro se asienta aunque la
// notificación no llegue. 2) Si un convenio tiene un mes nuevo cargado, avisa a los estudios activos.
export async function GET(req: NextRequest) {
  if (!cronAutorizado(req.headers)) return new NextResponse("No autorizado", { status: 401 });
  const db = servicio();
  const resumen = { sincronizadas: 0, cobros: 0, errores: 0, avisos: 0 };

  const { data: estudios } = await db
    .from("ca_estudios")
    .select("id, mp_preapproval_id, plan_pedido, estado")
    .or("mp_preapproval_id.not.is.null,plan_pedido.not.is.null");
  for (const e of estudios ?? []) {
    try {
      const ids = new Set<string>();
      if (e.mp_preapproval_id && e.estado !== "cancelada") ids.add(e.mp_preapproval_id);
      if (e.plan_pedido) for (const p of await buscarPreapprovals(referenciaSuscripcion(e.id, e.plan_pedido))) ids.add(p.id);
      for (const id of ids) {
        const r = await sincronizarSuscripcion(id);
        if (r) {
          resumen.sincronizadas++;
          resumen.cobros += r.cobrosNuevos;
        }
      }
    } catch (err) {
      resumen.errores++;
      console.error("[cron/contadores] estudio", e.id, err instanceof Error ? err.message : err);
    }
  }

  const { data: vistos } = await db.from("ca_contadores_escalas").select("convenio, ultimo_mes");
  const previo = new Map((vistos ?? []).map((v) => [v.convenio as string, v.ultimo_mes as string]));
  const nuevos: { id: ConvenioId; mes: string }[] = [];
  for (const c of CONVENIOS) {
    const mes = ultimoMes(c.id);
    const antes = previo.get(c.id);
    if (antes === mes) continue;
    await db.from("ca_contadores_escalas").upsert({ convenio: c.id, ultimo_mes: mes, avisado: new Date().toISOString() });
    // La primera corrida sólo anota: no hay «novedad» contra la que comparar.
    if (antes && mes > antes) nuevos.push({ id: c.id, mes });
  }

  if (nuevos.length) {
    const { data: activos } = await db
      .from("ca_estudios")
      .select("id, email, avisos, estado, pagado_hasta")
      .eq("avisos", true)
      .gt("pagado_hasta", new Date().toISOString());
    const { data: clientes } = await db.from("ca_estudio_clientes").select("estudio_id, convenio").is("borrado_at", null);
    const usa = new Map<string, Set<string>>();
    for (const c of clientes ?? []) usa.set(c.estudio_id, (usa.get(c.estudio_id) ?? new Set()).add(c.convenio));
    const mails = [];
    for (const est of activos ?? []) {
      const propios = usa.get(est.id);
      const suyos = nuevos.filter((n) => !propios || propios.size === 0 || propios.has(n.id));
      if (!suyos.length) continue;
      const lineas = suyos.map((n) => {
        const f = CONVENIOS.find((c) => c.id === n.id)!;
        const correccion = correccionReciente(n.id, hoyAR());
        return { texto: `${f.nombre} (${f.cct}): escala cargada hasta ${n.mes}`, correccion, url: `https://calcular.ar${f.pagina}` };
      });
      mails.push({
        from: FROM,
        to: [est.email],
        subject: suyos.length === 1 ? `Salió la escala nueva de ${CONVENIOS.find((c) => c.id === suyos[0].id)!.nombre}` : "Salieron escalas nuevas de tus convenios",
        html: `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;color:#1c1917"><p>Hola,</p><p>Ya cargamos y verificamos contra la fuente oficial:</p><ul>${lineas.map((l) => `<li><a href="${l.url}">${l.texto}</a>${l.correccion ? `<br>Es una corrección. ${l.correccion}` : ""}</li>`).join("")}</ul><p>Las planillas de tu cuenta ya bajan con la escala nueva: <a href="https://calcular.ar/contadores/panel">abrir mi cuenta</a>.</p><p style="color:#78716c;font-size:13px">Recibís este aviso por tu Plan Contadores. Lo apagás desde tu cuenta.</p></div>`,
        text: `Ya cargamos y verificamos contra la fuente oficial:\n${lineas.map((l) => `- ${l.texto}: ${l.url}${l.correccion ? `\n  Es una corrección. ${l.correccion}` : ""}`).join("\n")}\n\nTu cuenta: https://calcular.ar/contadores/panel`,
      });
    }
    if (mails.length) resumen.avisos = (await sendBatch(mails)).sent;
  }

  const facturas = await emitirPendientes().catch((e) => {
    console.error("[cron/contadores] facturas", e instanceof Error ? e.message : e);
    return null;
  });

  console.log("[cron/contadores]", JSON.stringify({ ...resumen, facturas }));
  return NextResponse.json({ ...resumen, facturas });
}
