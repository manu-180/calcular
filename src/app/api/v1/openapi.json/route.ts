import { NextResponse } from "next/server";
import { OPENAPI } from "@/lib/contadores/openapi";

export const dynamic = "force-static";

export function GET() {
  return NextResponse.json(OPENAPI, { headers: { "Access-Control-Allow-Origin": "*" } });
}
