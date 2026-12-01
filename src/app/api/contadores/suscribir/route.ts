import { NextResponse, type NextRequest } from "next/server";
import { usuarioActual } from "@/lib/auth/sesion";
import { permitido } from "@/lib/limite";
import { estudioDe, marcarPedido, referenciaSuscripcion } from "@/lib/contadores/estudio";
import { PLANES, esPlanPago } from "@/lib/contadores/planes";
import { crearPreapproval } from "@/lib/mp-preapproval";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SITE = "https://calcular.ar";
const ORIGENES = new Set([SITE, "https://www.calcular.ar", "http://localhost:3107", "http://localhost:3000"]);

function volver(req: NextRequest, ruta: string) {
  return NextResponse.redirect(new URL(ruta, req.url), 303);
}

// POST /api/contadores/suscribir (form con `plan`). Sin sesión, primero la cuenta: la suscripción
// queda atada al estudio del usuario, nunca a un mail suelto.
export async function POST(req: NextRequest) {
  const origen = req.headers.get("origin");
  // «null» es lo que manda el navegador desde /contadores/panel, que va con Referrer-Policy no-referrer.
  // Un POST de otro sitio igual llega sin la cookie de sesión (SameSite=Lax) y termina en el registro.
  if (origen && origen !== "null" && !ORIGENES.has(origen) && origen !== req.nextUrl.origin) return new NextResponse("Origen no permitido", { status: 403 });
  const fd = await req.formData().catch(() => null);
  const plan = String(fd?.get("plan") ?? "");
  if (!esPlanPago(plan)) return volver(req, "/contadores#planes");

  const usuario = await usuarioActual();
  if (!usuario) return volver(req, `/registro?next=${encodeURIComponent(`/contadores/panel?plan=${plan}`)}`);
  if (!(await permitido(`contadores-suscribir:${usuario.id}`, 8, 3600))) return volver(req, "/contadores/panel?error=demasiados");

  try {
    const estudio = await estudioDe(usuario.id, usuario.email);
    await marcarPedido(estudio.id, plan);
    const pre = await crearPreapproval({
      motivo: `calcular.ar · Plan Contadores ${PLANES[plan].nombre}`,
      referencia: referenciaSuscripcion(estudio.id, plan),
      email: usuario.email,
      monto: PLANES[plan].precio,
      volverA: `${SITE}/contadores/panel`,
    });
    return NextResponse.redirect(pre.init_point!, 303);
  } catch (e) {
    console.error("[contadores/suscribir]", e instanceof Error ? e.message : e);
    return volver(req, `/contadores/panel?error=mp&plan=${plan}`);
  }
}
