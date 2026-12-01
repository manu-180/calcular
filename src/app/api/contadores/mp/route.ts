import { NextResponse, type NextRequest } from "next/server";
import { permitido } from "@/lib/limite";
import { sincronizarSuscripcion } from "@/lib/contadores/estudio";
import { leerPagoAutorizado } from "@/lib/mp-preapproval";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Notificaciones de suscripciones de MP. El cuerpo es sólo una pista de QUÉ releer: la firma no está
// confirmada para subscription_* (doc del 1/12/2026), así que nada se decide con lo que dice el
// pedido. sincronizarSuscripcion vuelve a leer todo de MP con el token.
export async function POST(req: NextRequest) {
  // Cada notificación cuesta lecturas a MP con nuestro token: sin cupo, cualquiera podría gastarnos el
  // rate limit de MP y frenar los cobros.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "sin-ip";
  if (!(await permitido(`contadores-mp:${ip}`, 60, 60))) return NextResponse.json({ ok: false }, { status: 429 });
  const url = req.nextUrl;
  const cuerpo = (await req.json().catch(() => null)) as { type?: string; topic?: string; data?: { id?: string | number } } | null;
  const tipo = cuerpo?.type ?? cuerpo?.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic") ?? "";
  const id = String(cuerpo?.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  if (!id || id.length > 64) return NextResponse.json({ ok: true });
  try {
    if (tipo.includes("authorized_payment")) {
      const pago = await leerPagoAutorizado(id);
      if (pago?.preapproval_id) await sincronizarSuscripcion(pago.preapproval_id);
    } else if (tipo.includes("preapproval") && !tipo.includes("plan")) {
      await sincronizarSuscripcion(id);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[contadores/mp]", tipo, e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
