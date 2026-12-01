import { NextRequest, NextResponse } from "next/server";
import { cronAutorizado } from "@/lib/cron";
import { diaAR } from "@/lib/hora-argentina";
import { servicio } from "@/lib/supabase/servicio";
import { sumarMeses } from "@/lib/liquidador/motor";
import {
  COLS_EMPLEADA,
  avisarAportes,
  conciliarSuscripcion,
  emitirRecibo,
  type FilaCuenta,
  type FilaEmpleada,
  type FilaRecibo,
} from "@/lib/liquidador/servidor";

// Una vez por día (vercel.json). Cada paso es idempotente, así que una corrida fallida se recupera sola al
// día siguiente:
//   1. Concilia con MP cada suscripción conocida: estado de la cuenta y cobros nuevos a revenue_events.
//   2. Manda el recibo del mes que terminó a cada cuenta activa que todavía no lo recibió.
//   3. Del día 6 en adelante, el recordatorio de aportes del mes anterior a quien no lo recibió.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const AVISO_DESDE_DIA = 6;

export async function GET(req: NextRequest) {
  if (!cronAutorizado(req.headers)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const simular = req.nextUrl.searchParams.get("simular") === "1";
  const hoy = diaAR();
  const anterior = sumarMeses(hoy.slice(0, 7), -1);
  const s = servicio();
  const informe = { conciliadas: 0, cobrosNuevos: 0, recibos: 0, avisos: 0, errores: [] as string[] };

  const { data: cuentasData, error } = await s.from("ca_liq_cuentas").select("*");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  let cuentas = (cuentasData ?? []) as FilaCuenta[];

  if (!simular) {
    for (const c of cuentas.filter((c) => c.mp_preapproval_id && c.sub_estado !== "cancelada")) {
      try {
        const r = await conciliarSuscripcion(c.mp_preapproval_id!);
        informe.conciliadas++;
        informe.cobrosNuevos += r?.nuevos ?? 0;
      } catch (e) {
        informe.errores.push(`conciliar ${c.user_id}: ${e instanceof Error ? e.message : e}`);
      }
    }
    cuentas = ((await s.from("ca_liq_cuentas").select("*")).data ?? cuentas) as FilaCuenta[];
  }

  const activas = cuentas.filter((c) => c.sub_estado === "activa");
  if (activas.length) {
    const ids = activas.map((c) => c.user_id);
    const [emp, rec] = await Promise.all([
      s.from("ca_liq_empleadas").select(COLS_EMPLEADA).in("user_id", ids).is("baja_at", null),
      s.from("ca_liq_recibos").select("*").in("user_id", ids).eq("tipo", "mensual"),
    ]);
    const empleadas = (emp.data ?? []) as FilaEmpleada[];
    const recibos = (rec.data ?? []) as FilaRecibo[];

    for (const c of activas) {
      for (const e of empleadas.filter((x) => x.user_id === c.user_id)) {
        if (e.fecha_egreso && e.fecha_egreso.slice(0, 7) <= anterior) continue;
        const suyos = recibos.filter((r) => r.empleada_id === e.id);
        // No se liquida para atrás del primer recibo que tuvo: quien entró el 15/12 con el recibo de diciembre
        // no recibe noviembre.
        const primero = suyos.map((r) => r.periodo).sort()[0] ?? e.created_at.slice(0, 7);
        const yaEsta = suyos.find((r) => r.periodo === anterior);
        if (anterior >= primero && !yaEsta?.enviado_at && anterior >= e.fecha_ingreso.slice(0, 7)) {
          if (simular) {
            informe.recibos++;
            continue;
          }
          try {
            const r = await emitirRecibo({ cuenta: c, empleada: e, periodo: anterior, gratis: false });
            if (r?.enviado) informe.recibos++;
          } catch (err) {
            informe.errores.push(`recibo ${e.id}: ${err instanceof Error ? err.message : err}`);
          }
          continue;
        }
        if (Number(hoy.slice(8, 10)) >= AVISO_DESDE_DIA && yaEsta?.enviado_at && !yaEsta.aviso_aportes_at) {
          const vence = (yaEsta.datos as { aportes?: { vence?: string } }).aportes?.vence;
          if (vence && vence >= hoy) {
            if (simular) informe.avisos++;
            else if (await avisarAportes({ cuenta: c, empleada: e, fila: yaEsta })) informe.avisos++;
          }
        }
      }
    }
  }

  if (informe.errores.length) console.error("[cron/liquidador]", informe.errores.join(" | "));
  return NextResponse.json({ ok: informe.errores.length === 0, simular, hoy, periodo: anterior, ...informe });
}
