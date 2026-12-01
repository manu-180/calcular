import type { NextRequest } from "next/server";
import { autorizar, error, opciones, respuesta } from "@/lib/contadores/api";
import { escala } from "@/lib/contadores/escalas";
import { diaAR } from "@/lib/hora-argentina";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return opciones();
}

// GET /api/v1/escalas?convenio=comercio&categoria=vendedor-a&mes=2026-11[&zona=a][&rama=lineas]
export async function GET(req: NextRequest) {
  const auth = await autorizar(req.headers);
  if (!auth.ok) return auth.res;
  const q = req.nextUrl.searchParams;
  const convenio = q.get("convenio");
  const categoria = q.get("categoria");
  if (!convenio || !categoria) return error(400, "faltan_datos", "Mandá convenio y categoria. La lista sale de /api/v1/convenios.", auth.cabeceras);
  const r = escala({ convenio, categoria, mes: q.get("mes"), zona: q.get("zona"), rama: q.get("rama") }, diaAR().slice(0, 7));
  if (!r.ok) return error(400, `${r.campo}_invalido`, r.error, auth.cabeceras);
  return respuesta({ data: r.escala }, 200, auth.cabeceras);
}
