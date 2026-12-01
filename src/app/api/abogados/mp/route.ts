import { NextRequest, NextResponse } from "next/server";
import { obtenerPagoSiExiste } from "@/lib/mp";
import { activarEstudio } from "@/lib/abogados/servidor";
import { leerReferencia, precioEsperado } from "@/lib/abogados/catalogo";

export const runtime = "nodejs";

// No se confía en el cuerpo: el pago se vuelve a pedir a MercadoPago, que es la fuente de verdad.
async function idDelAviso(req: NextRequest): Promise<string | null> {
  const q = req.nextUrl.searchParams;
  const tipo = q.get("type") ?? q.get("topic");
  let id = q.get("data.id") ?? q.get("id");
  let tipoCuerpo: unknown = null;
  try {
    const b = (await req.json()) as { type?: unknown; data?: { id?: unknown } };
    tipoCuerpo = b?.type;
    if (b?.data?.id != null) id = String(b.data.id);
  } catch {}
  if ((tipo ?? tipoCuerpo) !== "payment") return null;
  return id && /^\d{6,20}$/.test(id) ? id : null;
}

export async function POST(req: NextRequest) {
  const id = await idDelAviso(req);
  if (!id) return NextResponse.json({ ok: true, ignorado: "no es un pago" });

  const pago = await obtenerPagoSiExiste(id);
  if (!pago) return NextResponse.json({ ok: true, ignorado: "pago desconocido" });
  const ref = leerReferencia(pago.external_reference);
  if (!ref) return NextResponse.json({ ok: true, ignorado: "no es de un estudio" });
  if (pago.status !== "approved") return NextResponse.json({ ok: true, estado: pago.status ?? "desconocido" });
  if (pago.currency_id !== "ARS" || pago.transaction_amount !== ref.precio || !precioEsperado(ref.precio)) {
    console.error("[abogados/mp] monto inesperado", id, pago.transaction_amount, ref.precio);
    return NextResponse.json({ ok: true, ignorado: "monto inesperado" });
  }
  const r = await activarEstudio({ paymentId: id, estudioId: ref.estudioId, monto: ref.precio });
  return NextResponse.json({ ok: true, duplicado: r.duplicado });
}
