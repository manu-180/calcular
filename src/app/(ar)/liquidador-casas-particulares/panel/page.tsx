import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/auth/sesion";
import { servicio } from "@/lib/supabase/servicio";
import { LIQUIDADOR } from "@/data/liquidador-casas";
import { periodoTexto, sumarMeses, type LiquidacionFinal, type ReciboMes } from "@/lib/liquidador/motor";
import { buscarSuscripcionesDe } from "@/lib/liquidador/mp";
import { COLS_EMPLEADA, conciliarSuscripcion, cuentaDe, type FilaEmpleada, type FilaRecibo } from "@/lib/liquidador/servidor";
import { ReciboVivo } from "@/components/liquidador/ReciboVivo";
import { BorrarDatos, CancelarSuscripcion, EditarEmpleada, TerminarRelacion } from "@/components/liquidador/PanelAcciones";
import { suscribirme } from "@/app/(ar)/liquidador-casas-particulares/acciones";
import { hoyAR } from "@/lib/hoy";

export const metadata: Metadata = { title: "Tu liquidador de casas particulares", robots: { index: false, follow: false } };

const pesos = (n: number) => `$${Number(n).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const precio = `$${LIQUIDADOR.precioMensual.toLocaleString("es-AR")}`;

const ESTADOS = {
  prueba: { texto: "Prueba", tono: "bg-zinc-100 text-zinc-700" },
  pendiente: { texto: "Falta el pago", tono: "bg-amber-50 text-amber-800 ring-1 ring-amber-200" },
  activa: { texto: "Activo", tono: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200" },
  pausada: { texto: "Pausado", tono: "bg-amber-50 text-amber-800 ring-1 ring-amber-200" },
  cancelada: { texto: "Cancelado", tono: "bg-zinc-100 text-zinc-600" },
} as const;

export default async function PanelLiquidador({ searchParams }: { searchParams: Promise<{ sub?: string }> }) {
  const u = await usuarioActual().catch(() => null);
  if (!u) redirect(`/login?next=${encodeURIComponent(LIQUIDADOR.rutaPanel)}`);
  const { sub } = await searchParams;

  // Al volver de Mercado Pago el estado se trae en el momento: la persona ve «Activo» sin esperar al aviso.
  if (sub === "vuelta") {
    try {
      const [ultima] = await buscarSuscripcionesDe(u.id);
      if (ultima) await conciliarSuscripcion(ultima.id, ultima);
    } catch (e) {
      console.error("[liquidador] conciliar a la vuelta:", e instanceof Error ? e.message : e);
    }
  }

  const s = servicio();
  const [cuenta, emp, rec] = await Promise.all([
    cuentaDe(u.id),
    s.from("ca_liq_empleadas").select(COLS_EMPLEADA).eq("user_id", u.id).order("created_at"),
    s.from("ca_liq_recibos").select("*").eq("user_id", u.id).order("periodo", { ascending: false }).limit(60),
  ]);
  const empleadas = (emp.data ?? []) as FilaEmpleada[];
  const recibos = (rec.data ?? []) as FilaRecibo[];

  if (!cuenta || empleadas.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Todavía no cargaste a nadie</h1>
        <Link href={LIQUIDADOR.ruta} className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-zinc-900 px-6 font-semibold text-white transition-[transform,background-color] hover:bg-zinc-800 active:scale-[0.98]">
          Cargar a mi empleada
        </Link>
      </div>
    );
  }

  const estado = ESTADOS[cuenta.sub_estado];
  const activa = cuenta.sub_estado === "activa";
  const proximo = periodoTexto(hoyAR().slice(0, 7));

  return (
    <div className="space-y-10 [--fondo-recibo:#ffffff]">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-500">{cuenta.email}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-zinc-900">Tu liquidador</h1>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${estado.tono}`}>{estado.texto}</span>
      </header>

      {(sub === "mail" || sub === "error") && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {sub === "mail"
            ? "Mercado Pago no aceptó ese mail. Usá el mismo con el que entrás a tu cuenta de Mercado Pago."
            : "No pudimos abrir Mercado Pago. Probá de nuevo en un minuto."}
        </p>
      )}

      {!activa && (
        <section className="flex flex-col gap-5 rounded-3xl bg-zinc-900 p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <h2 className="text-xl font-semibold">
              {cuenta.sub_estado === "pendiente" ? "Falta terminar el pago" : `Que el recibo de ${proximo} llegue solo`}
            </h2>
            <p className="mt-1 text-[15px] text-zinc-300">
              {precio} por mes con Mercado Pago. Recibo, aguinaldo, vacaciones, aviso de ARCA y liquidación final.
            </p>
          </div>
          <form action={suscribirme} className="flex w-full flex-col gap-2 sm:w-72">
            <label className="text-xs text-zinc-400" htmlFor="email-mp">Mail de tu cuenta de Mercado Pago</label>
            <input
              id="email-mp"
              name="email_mp"
              type="email"
              defaultValue={cuenta.email}
              autoComplete="email"
              className="min-h-11 rounded-xl border border-white/15 bg-white/5 px-3.5 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-white/40 focus:ring-4 focus:ring-white/10"
            />
            <button
              type="submit"
              data-evento="cta_compra"
              data-producto={LIQUIDADOR.slug}
              data-ubicacion="panel"
              className="inline-flex min-h-12 w-full items-center justify-center whitespace-nowrap rounded-xl bg-white px-6 text-[15px] font-semibold text-zinc-900 transition-[transform,background-color] duration-200 ease-[var(--ease-fluid)] hover:-translate-y-px hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30 active:translate-y-0"
            >
              {cuenta.sub_estado === "pendiente" ? "Ir a pagar" : "Activar por " + precio + "/mes"}
            </button>
          </form>
        </section>
      )}

      {empleadas.map((e) => {
        const suyos = recibos.filter((r) => r.empleada_id === e.id);
        const ultimo = suyos.find((r) => r.tipo === "mensual");
        const final = suyos.find((r) => r.tipo === "final");
        return (
          <section key={e.id} className="grid gap-8 lg:grid-cols-[1fr_24rem]">
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-zinc-900">{e.nombre}</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  {e.horas_semanales} h por semana · {e.modalidad === "con-retiro" ? "con retiro" : "sin retiro"} · desde {e.fecha_ingreso.split("-").reverse().join("/")}
                  {e.fecha_egreso ? ` · hasta ${e.fecha_egreso.split("-").reverse().join("/")}` : ""}
                </p>
              </div>

              {activa && !e.fecha_egreso && (
                <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                  El recibo de {proximo} te llega el 1 de {periodoTexto(sumarMeses(hoyAR().slice(0, 7), 1)).split(" de ")[0]}.
                </p>
              )}

              <div>
                <h3 className="text-sm font-semibold text-zinc-900">Recibos</h3>
                <ul className="mt-2 divide-y divide-zinc-900/[0.07] rounded-2xl border border-zinc-900/[0.08] bg-white">
                  {suyos.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-4 px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-900">
                          {r.tipo === "final" ? "Liquidación final" : mayuscula(periodoTexto(r.periodo))}
                          {r.gratis && <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium normal-case text-zinc-600">prueba</span>}
                        </p>
                        <p className="text-xs tabular-nums text-zinc-500">{pesos(r.total)}</p>
                      </div>
                      <a
                        href={`/api/liquidador/recibo/${r.id}`}
                        className="inline-flex min-h-10 shrink-0 items-center rounded-lg px-3 text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/40"
                      >
                        PDF
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-2">
                {!e.fecha_egreso && <EditarEmpleada e={e} />}
                {!e.fecha_egreso && <TerminarRelacion e={e} habilitado={activa} />}
              </div>
              {final && (
                <p className="text-sm text-zinc-600">
                  Liquidación final: <strong className="tabular-nums text-zinc-900">{pesos((final.datos as LiquidacionFinal).total)}</strong>
                </p>
              )}
            </div>
            {ultimo && <ReciboVivo recibo={ultimo.datos as ReciboMes} trabajadora={e.nombre} empleador={cuenta.nombre ?? undefined} compacto />}
          </section>
        );
      })}

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-900/10 pt-6">
        <Link href={LIQUIDADOR.ruta} className="text-sm font-medium text-emerald-700 underline-offset-4 hover:underline">
          Sumar otra persona
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {cuenta.mp_preapproval_id && ["activa", "pendiente", "pausada"].includes(cuenta.sub_estado) && <CancelarSuscripcion />}
          <BorrarDatos />
        </div>
      </footer>
    </div>
  );
}
