import { NextResponse } from "next/server";
import { usuarioActual } from "@/lib/auth/sesion";
import { servicio } from "@/lib/supabase/servicio";
import { COLS_EMPLEADA, cuentaDe, type FilaEmpleada, type FilaRecibo } from "@/lib/liquidador/servidor";
import { pdfLiquidacionFinal, pdfRecibo } from "@/lib/liquidador/pdf";
import type { LiquidacionFinal, ReciboMes } from "@/lib/liquidador/motor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// El PDF se rearma desde la foto guardada en `datos`: un cambio de escala posterior no cambia un recibo ya firmado.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const u = await usuarioActual().catch(() => null);
  if (!u) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent("/liquidador-casas-particulares/panel")}`, "https://calcular.ar"));
  if (!UUID.test(id)) return new NextResponse("No encontrado", { status: 404 });
  const s = servicio();
  const { data: rec } = await s.from("ca_liq_recibos").select("*").eq("id", id).eq("user_id", u.id).maybeSingle();
  if (!rec) return new NextResponse("No encontrado", { status: 404 });
  const r = rec as FilaRecibo;
  const [{ data: emp }, cuenta] = await Promise.all([
    s.from("ca_liq_empleadas").select(COLS_EMPLEADA).eq("id", r.empleada_id).single(),
    cuentaDe(u.id),
  ]);
  if (!emp || !cuenta) return new NextResponse("No encontrado", { status: 404 });
  const e = emp as FilaEmpleada;
  const partes = { empleador: cuenta.nombre || cuenta.email, cuit: cuenta.cuit, trabajadora: e.nombre, cuil: e.cuil, fechaIngreso: e.fecha_ingreso };
  const pdf = r.tipo === "final" ? await pdfLiquidacionFinal(r.datos as LiquidacionFinal, partes) : await pdfRecibo(r.datos as ReciboMes, partes);
  const nombre = r.tipo === "final" ? "liquidacion-final" : `recibo-${r.periodo}`;
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${nombre}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
