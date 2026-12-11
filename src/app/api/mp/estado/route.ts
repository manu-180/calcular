import { NextRequest, NextResponse } from "next/server";
import { productoPorSlug } from "@/lib/mp";
import { servicio } from "@/lib/supabase/servicio";
import { yaPago } from "@/lib/retorno-pago";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VENTANA_MS = 96 * 3_600_000;

// Sólo contesta sí o no, y para saberlo hay que tener el id aleatorio del visitante.
export async function POST(req: NextRequest) {
  const cuerpo = (await req.json().catch(() => null)) as { vid?: unknown; p?: unknown } | null;
  const vid = typeof cuerpo?.vid === "string" && /^[\w-]{8,64}$/.test(cuerpo.vid) ? cuerpo.vid : null;
  const slug = typeof cuerpo?.p === "string" ? cuerpo.p : null;
  if (!vid || !slug || productoPorSlug(slug)?.slug !== slug) return new NextResponse(null, { status: 400 });

  const { data, error } = await servicio()
    .from("ca_checkouts")
    .select("estado")
    .eq("vid", vid)
    .eq("producto", slug)
    .gte("ts", new Date(Date.now() - VENTANA_MS).toISOString())
    .limit(50)
    .abortSignal(AbortSignal.timeout(4000));
  if (error) {
    console.error("[mp/estado] ca_checkouts:", error.code, error.message);
    return new NextResponse(null, { status: 503 });
  }
  return NextResponse.json({ pagado: yaPago(data.map((f) => f.estado)) }, { headers: { "cache-control": "no-store" } });
}
