import type { ReciboMes } from "@/lib/liquidador/motor";
import { NumeroVivo } from "@/components/liquidador/NumeroVivo";

const pesos = (n: number) => `$${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * El recibo dibujado como el documento que es: papel, perforación y firma. Es la misma estructura que el
 * PDF (src/lib/liquidador/pdf.ts) para que lo que se ve en la pantalla sea lo que llega por mail.
 */
export function ReciboVivo({
  recibo,
  trabajadora,
  empleador,
  compacto = false,
}: {
  recibo: ReciboMes;
  trabajadora: string;
  empleador?: string;
  compacto?: boolean;
}) {
  return (
    <figure
      aria-label={`Recibo de ${recibo.periodoTexto}`}
      className="relative overflow-hidden rounded-2xl bg-white text-zinc-900 shadow-[0_1px_0_rgba(0,0,0,0.04),0_24px_60px_-28px_rgba(15,23,42,0.35)] ring-1 ring-zinc-900/[0.07]"
    >
      <div className="bg-emerald-800 px-6 pb-5 pt-6 text-white">
        <div className="flex items-baseline justify-between gap-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200">Recibo de sueldo</p>
          <p className="text-[11px] font-medium text-emerald-200/80">calcular.ar</p>
        </div>
        <p className="mt-2 text-lg font-semibold leading-tight">{recibo.periodoTexto.charAt(0).toUpperCase() + recibo.periodoTexto.slice(1)}</p>
        <p className="mt-0.5 truncate text-sm text-emerald-100/90">
          {trabajadora || "Tu empleada"} · {recibo.categoria}
        </p>
      </div>

      <div className="px-6 py-5">
        <dl className="space-y-3">
          {recibo.conceptos.map((c) => (
            <div key={c.concepto} className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <dt className="text-sm font-medium">{c.concepto}</dt>
                {!compacto && <dd className="mt-0.5 hidden text-xs leading-snug text-zinc-500 sm:block">{c.detalle}</dd>}
              </div>
              <dd className="shrink-0 text-sm tabular-nums text-zinc-800">{pesos(c.importe)}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 flex items-end justify-between gap-4 rounded-xl bg-emerald-50 px-4 py-3.5">
          <span className="text-sm font-semibold text-emerald-900">Total a cobrar</span>
          <span className="text-2xl font-bold tabular-nums tracking-tight text-emerald-900">
            <NumeroVivo valor={recibo.total} />
          </span>
        </div>

        {!compacto && (
          <div className="mt-6 hidden grid-cols-2 gap-6 pt-2 sm:grid">
            {["Firma del trabajador/a", `Firma de ${empleador || "el empleador/a"}`].map((f) => (
              <div key={f}>
                <div className="h-8 border-b border-zinc-300" />
                <p className="mt-1.5 truncate text-[11px] text-zinc-500">{f}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="relative border-t border-dashed border-zinc-200 bg-zinc-50/80 px-6 py-4">
        <span aria-hidden className="absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full bg-[var(--fondo-recibo,#f4f4f5)]" />
        <span aria-hidden className="absolute -right-2.5 -top-2.5 h-5 w-5 rounded-full bg-[var(--fondo-recibo,#f4f4f5)]" />
        <div className="flex items-baseline justify-between gap-4">
          <p className="text-xs text-zinc-600">
            A ARCA <span className="text-zinc-400">· vence el {recibo.aportes.venceTexto}</span>
          </p>
          <p className="text-sm font-semibold tabular-nums text-zinc-800">{pesos(recibo.aportes.total)}</p>
        </div>
        <p className="mt-1 text-[11px] leading-snug text-zinc-400">
          {recibo.escala.anexo} de la {recibo.escala.norma.split(" (")[0]} · no se descuenta del sueldo
        </p>
      </div>
    </figure>
  );
}
