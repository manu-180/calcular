import { NextRequest, NextResponse } from "next/server";
import { PRODUCTOS } from "@/lib/mp";
import { servirArchivoProducto } from "@/lib/entrega";
import { dentroDelCupoEntrega, ipDelPedido } from "@/lib/acceso-entrega";
import { puedeDescargar, suscripcionPorId, tokenValido } from "@/lib/suscripcion/servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// El enlace de cada mail de la suscripción. Baja siempre el archivo del deploy de hoy, así que el
// mail viejo también trae la escala nueva.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  if (!(await dentroDelCupoEntrega(ipDelPedido(req.headers)))) {
    return new NextResponse("Demasiados intentos. Probá de nuevo en unos minutos.", { status: 429, headers: { "Retry-After": "600" } });
  }
  let s;
  try {
    s = await suscripcionPorId(sp.get("s"));
  } catch (e) {
    console.error("[suscripcion/descargar]", e instanceof Error ? e.message : e);
    return new NextResponse("No pudimos verificar la suscripción. Probá de nuevo en un rato.", { status: 502 });
  }
  if (!s || !tokenValido(s, sp.get("t"))) return new NextResponse("Enlace inválido", { status: 404 });
  if (!puedeDescargar(s)) {
    return NextResponse.redirect(new URL(`${PRODUCTOS[s.producto].rutaLanding}?suscripcion=vencida#suscripcion`, "https://calcular.ar"), 303);
  }
  return servirArchivoProducto(PRODUCTOS[s.producto]);
}
