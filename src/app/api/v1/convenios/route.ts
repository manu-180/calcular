import type { NextRequest } from "next/server";
import { autorizar, opciones, respuesta } from "@/lib/contadores/api";
import { CONVENIOS } from "@/lib/contadores/escalas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return opciones();
}

export async function GET(req: NextRequest) {
  const auth = await autorizar(req.headers);
  if (!auth.ok) return auth.res;
  return respuesta({ data: CONVENIOS.map(({ pagina, ...c }) => ({ ...c, pagina: `https://calcular.ar${pagina}` })) }, 200, auth.cabeceras);
}
