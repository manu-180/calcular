import { NextResponse, after, type NextRequest } from "next/server";
import { usuarioActual } from "@/lib/auth/sesion";
import { servirArchivoProducto } from "@/lib/entrega";
import { productoPorSlug } from "@/lib/mp";
import { registrarEvento } from "@/lib/rastreo-servidor";
import { estudioDe } from "@/lib/contadores/estudio";
import { planVigente } from "@/lib/contadores/planes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/contadores/planilla/:slug: cualquier planilla del catálogo, la versión del día, para un
// estudio con el plan pago vigente.
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const producto = productoPorSlug(slug);
  if (!producto || producto.entrega !== "xlsx") return new NextResponse("No encontrado", { status: 404 });
  const usuario = await usuarioActual();
  if (!usuario) {
    const login = new URL("/login", req.url);
    login.searchParams.set("next", "/contadores/panel");
    return NextResponse.redirect(login, 303);
  }
  const estudio = await estudioDe(usuario.id, usuario.email);
  if (planVigente(estudio) === "gratis") return NextResponse.redirect(new URL("/contadores#planes", req.url), 303);
  after(() => registrarEvento({ tipo: "descarga", path: "/contadores/panel", producto: producto.slug, userId: usuario.id, props: { via: "contadores" } }));
  return servirArchivoProducto(producto);
}
