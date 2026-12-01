import { NextRequest, NextResponse } from "next/server";
import { darDeBaja, suscripcionPorId, tokenValido } from "@/lib/suscripcion/servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Sólo POST: los lectores de correo y los antivirus abren los enlaces de los mails con GET, y eso
// no puede dar de baja a nadie. La página /suscripcion/baja es la que manda este POST.
export async function POST(req: NextRequest) {
  const datos = await req.formData().catch(() => null);
  const id = String(datos?.get("s") ?? "");
  const t = String(datos?.get("t") ?? "");
  const conJs = req.headers.get("accept")?.includes("application/json");
  const s = await suscripcionPorId(id).catch(() => null);
  if (!s || !tokenValido(s, t)) {
    return conJs ? NextResponse.json({ ok: false }, { status: 404 }) : new NextResponse("Enlace inválido", { status: 404 });
  }
  try {
    const r = await darDeBaja(s);
    if (conJs) return NextResponse.json({ ok: true, estado: r.estado, hasta: r.proximo_cobro_at });
  } catch (e) {
    console.error("[suscripcion/baja]", e instanceof Error ? e.message : e);
    if (conJs) return NextResponse.json({ ok: false }, { status: 502 });
  }
  return NextResponse.redirect(`https://calcular.ar/suscripcion/baja?s=${s.id}&t=${encodeURIComponent(t)}&listo=1`, 303);
}
