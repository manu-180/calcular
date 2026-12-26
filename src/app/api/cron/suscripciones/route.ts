import { NextRequest, NextResponse } from "next/server";
import { avisarCompradores } from "@/lib/compra/aviso-escala";
import { cronAutorizado } from "@/lib/cron";
import { servicio } from "@/lib/supabase/servicio";
import { enviarVersionesNuevas, reconciliar, type Suscripcion } from "@/lib/suscripcion/servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Dos cosas por corrida, en este orden:
//   1. Trae de MP el estado y los cobros de cada suscripción viva: asienta cada cobro en
//      revenue_events, avisa el pago rechazado y marca las bajas. No depende de que MP mande el
//      webhook de suscripciones (la doc dice que no se configura desde el panel).
//   2. Si el deploy de hoy trae una escala nueva de un convenio, les manda la planilla a sus
//      suscriptores. El deploy lo dispara datos-vivos (21:30 UTC), por eso este cron corre después.
export async function GET(req: NextRequest) {
  if (!cronAutorizado(req.headers)) return new NextResponse("No autorizado", { status: 401 });
  // Sólo lectura: a cuántos compradores se les escribiría, sin mandar nada.
  if (req.nextUrl.searchParams.get("simular") === "compradores") {
    const r = await avisarCompradores({ simular: true }).catch((e) => ({ error: e instanceof Error ? e.message : String(e) }));
    return NextResponse.json(r, { status: "error" in r ? 502 : 200 });
  }
  const hace3dias = new Date(Date.now() - 3 * 86400_000).toISOString();
  const { data, error } = await servicio()
    .from("ca_suscripciones")
    .select("*")
    .not("mp_preapproval_id", "is", null)
    .or(`estado.in.(activa,pausada,pago_rechazado),and(estado.eq.iniciada,creada_at.gte.${hace3dias})`)
    .order("actualizada_at", { ascending: true })
    .limit(400);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  let revisadas = 0;
  let fallidas = 0;
  for (const s of (data ?? []) as Suscripcion[]) {
    try {
      await reconciliar(s);
      revisadas++;
    } catch (e) {
      fallidas++;
      console.error("[cron/suscripciones]", s.id, e instanceof Error ? e.message : e);
    }
  }
  const versiones = await enviarVersionesNuevas().catch((e) => {
    console.error("[cron/suscripciones] versiones:", e instanceof Error ? e.message : e);
    return { enviados: 0, fallidos: -1 };
  });
  const compradores = await avisarCompradores().catch((e) => {
    console.error("[cron/suscripciones] compradores:", e instanceof Error ? e.message : e);
    return { activo: true, elegidos: {}, enviados: 0, fallidos: -1 };
  });
  return NextResponse.json({ ok: fallidas === 0 && versiones.fallidos === 0 && compradores.fallidos === 0, revisadas, fallidas, versiones, compradores });
}
