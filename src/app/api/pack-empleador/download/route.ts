import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { obtenerPagoSiExiste } from "@/lib/mp";
import { habilitaPack, packDelPago } from "@/lib/pack";
import { ID_PAGO, dentroDelCupoEntrega, ipDelPedido } from "@/lib/acceso-entrega";
import { nombreDescarga } from "@/lib/nombre-archivo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/pack-empleador/download?payment_id=... — el pack que se sumó con la casilla del checkout.
// Mismo gate que las planillas: el pago se re-consulta a MP y tiene que traer el pack por la suma exacta.
// Qué pack se baja sale del pago (la planilla comprada), nunca de la URL.
export async function GET(req: NextRequest) {
  const paymentId = req.nextUrl.searchParams.get("payment_id") ?? req.nextUrl.searchParams.get("collection_id");
  if (!paymentId || !ID_PAGO.test(paymentId)) return new NextResponse("payment_id inválido", { status: 400 });
  if (!(await dentroDelCupoEntrega(ipDelPedido(req.headers)))) {
    return new NextResponse("Demasiados intentos. Probá de nuevo en unos minutos.", { status: 429, headers: { "Retry-After": "600" } });
  }

  let pago;
  try {
    pago = await obtenerPagoSiExiste(paymentId);
  } catch (e) {
    console.error("[descarga/pack-empleador] verificación MP falló", paymentId, e);
    return new NextResponse("No pudimos verificar el pago", { status: 502 });
  }
  if (!pago) return new NextResponse("No encontramos ese pago", { status: 404 });

  const pack = packDelPago(pago);
  if (!pack || !habilitaPack(pago)) {
    console.warn(`[descarga/pack-empleador] rechazada · pago ${paymentId} · estado ${pago.status ?? "?"}`);
    return new NextResponse("Este pago no incluye el pack del empleador", { status: 403 });
  }

  let bytes: Buffer;
  try {
    bytes = await readFile(path.join(process.cwd(), "private", pack.archivo));
  } catch (e) {
    console.error("[descarga/pack-empleador] archivo no disponible en el bundle", pack.archivo, e);
    return new NextResponse("Archivo no disponible", { status: 500 });
  }
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombreDescarga(pack.archivo)}"`,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, no-store",
    },
  });
}
