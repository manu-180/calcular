import "server-only";
import { NextResponse } from "next/server";
import { permitido } from "@/lib/limite";
import { servicio } from "@/lib/supabase/servicio";
import { claveDelPedido, hashClave } from "./claves";
import { PLANES } from "./planes";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, X-Api-Key",
  "Access-Control-Max-Age": "86400",
};

export function respuesta(cuerpo: unknown, status = 200, extra: Record<string, string> = {}): NextResponse {
  return NextResponse.json(cuerpo, { status, headers: { ...CORS, "Cache-Control": "no-store", ...extra } });
}

export function opciones(): NextResponse {
  return new NextResponse(null, { status: 204, headers: CORS });
}

const DOCS = "https://calcular.ar/contadores/api";

export function error(status: number, codigo: string, mensaje: string, extra: Record<string, string> = {}): NextResponse {
  return respuesta({ error: { codigo, mensaje, docs: DOCS } }, status, extra);
}

export type Autorizado = { ok: true; cabeceras: Record<string, string> } | { ok: false; res: NextResponse };

// La clave se valida y el pedido se cuenta en una sola llamada atómica a la base. Si la base no
// responde, la API cierra (503): a diferencia del login, acá fallar abierto regala el producto.
export async function autorizar(headers: Headers): Promise<Autorizado> {
  const clave = claveDelPedido(headers);
  if (!clave) return { ok: false, res: error(401, "sin_clave", "Mandá tu clave en el encabezado Authorization: Bearer ca_live_…") };
  const hash = hashClave(clave);
  if (!(await permitido(`api:${hash}`, 120, 60))) {
    return { ok: false, res: error(429, "rafaga", "Más de 120 pedidos por minuto con esta clave. Esperá un minuto.", { "Retry-After": "60" }) };
  }
  try {
    const { data, error: e } = await servicio()
      .rpc("ca_api_consumir", {
        p_hash: hash,
        p_tope_gratis: PLANES.gratis.pedidosApi,
        p_tope_inicial: PLANES.inicial.pedidosApi,
        p_tope_estudio: PLANES.estudio.pedidosApi,
        p_tope_pro: PLANES.pro.pedidosApi,
      })
      .abortSignal(AbortSignal.timeout(3000));
    if (e || !data) throw new Error(e?.message ?? "sin respuesta");
    const r = data as { ok: boolean; motivo?: string; plan?: string; tope?: number; usados?: number };
    if (!r.ok && r.motivo === "clave") return { ok: false, res: error(401, "clave_invalida", "La clave no existe o fue revocada.") };
    const cabeceras = {
      "X-Plan": String(r.plan ?? ""),
      "X-RateLimit-Limit": String(r.tope ?? 0),
      "X-RateLimit-Remaining": String(Math.max(0, (r.tope ?? 0) - (r.usados ?? 0))),
    };
    if (!r.ok) {
      return { ok: false, res: error(429, "tope_mensual", `Llegaste a los ${r.tope} pedidos del mes de tu plan. Pasate a un plan mayor en calcular.ar/contadores.`, cabeceras) };
    }
    return { ok: true, cabeceras };
  } catch (e) {
    console.error("[api/v1] ca_api_consumir:", e instanceof Error ? e.message : e);
    return { ok: false, res: error(503, "no_disponible", "No pudimos validar la clave. Probá de nuevo en un rato.", { "Retry-After": "30" }) };
  }
}
