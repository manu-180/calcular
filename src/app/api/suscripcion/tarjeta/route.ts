import { NextRequest, NextResponse } from "next/server";
import { PRODUCTOS } from "@/lib/mp";
import { obtenerPreapproval } from "@/lib/suscripcion/mp";
import { suscripcionPorId, tokenValido } from "@/lib/suscripcion/servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Botón «Actualizar el medio de pago» del mail de cobro rechazado: lleva al checkout de la misma
// suscripción en MP. Si MP ya la canceló después de los reintentos, vuelve a la oferta para
// suscribirse de nuevo.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const s = await suscripcionPorId(sp.get("s")).catch(() => null);
  if (!s || !tokenValido(s, sp.get("t"))) return new NextResponse("Enlace inválido", { status: 404 });
  const landing = `https://calcular.ar${PRODUCTOS[s.producto].rutaLanding}#suscripcion`;
  if (!s.mp_preapproval_id) return NextResponse.redirect(landing, 303);
  try {
    const pre = await obtenerPreapproval(s.mp_preapproval_id);
    if (pre.status !== "cancelled" && pre.init_point) return NextResponse.redirect(pre.init_point, 303);
  } catch (e) {
    console.error("[suscripcion/tarjeta]", e instanceof Error ? e.message : e);
    if (s.init_point) return NextResponse.redirect(s.init_point, 303);
  }
  return NextResponse.redirect(landing, 303);
}
