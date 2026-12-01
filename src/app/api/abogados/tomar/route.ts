import { NextRequest, NextResponse } from "next/server";
import { servicio } from "@/lib/supabase/servicio";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get("t") ?? "";
  if (!/^[0-9a-f]{64}$/.test(t)) return NextResponse.redirect(new URL("/abogados", req.url));
  await servicio()
    .from("ca_abogados_pedidos")
    .update({ estado: "aceptado", aceptado_at: new Date().toISOString() })
    .eq("token", t)
    .eq("estado", "enviado");
  await servicio().from("ca_abogados_pedidos").update({ aceptado_at: new Date().toISOString() }).eq("token", t).is("aceptado_at", null);
  return NextResponse.redirect(new URL("/abogados/tomado", req.url));
}
