import { NextRequest, NextResponse } from "next/server";
import { cronAutorizado } from "@/lib/cron";
import { avisarVencimientos } from "@/lib/abogados/servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!cronAutorizado(req.headers)) return NextResponse.json({ error: "no autorizado" }, { status: 401 });
  const avisados = await avisarVencimientos();
  return NextResponse.json({ ok: true, avisados });
}
