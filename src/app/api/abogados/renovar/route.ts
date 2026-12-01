import { NextRequest, NextResponse } from "next/server";
import { servicio } from "@/lib/supabase/servicio";
import { PRECIO_MENSUAL, provincia } from "@/lib/abogados/catalogo";
import { crearCobro } from "@/lib/abogados/servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get("e") ?? "";
  if (!/^[0-9a-f]{64}$/.test(t)) return NextResponse.redirect(new URL("/abogados", req.url));
  const { data } = await servicio().from("ca_abogados_estudios").select("id,email,nombre,provincia,estado").eq("token", t).maybeSingle();
  if (!data || data.estado === "baja") return NextResponse.redirect(new URL("/abogados", req.url));
  const zona = provincia(data.provincia)?.zona ?? "b";
  try {
    return NextResponse.redirect(await crearCobro(data, PRECIO_MENSUAL[zona]));
  } catch (e) {
    console.error("[abogados/renovar]", e instanceof Error ? e.message : e);
    return NextResponse.redirect(new URL("/abogados?pago=fallo", req.url));
  }
}
