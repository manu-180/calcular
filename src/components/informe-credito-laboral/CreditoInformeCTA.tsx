import { ComprarDesdeResultado } from "@/components/compra/ComprarDesdeResultado";
import type { ResultadoCredito } from "@/lib/actualizacion-creditos";
import { InformeCreditoMiniatura } from "@/components/informe-credito-laboral/InformeCreditoMiniatura";
import { RUTA_LANDING_INFORME, SLUG_INFORME } from "@/app/(ar)/informes/credito-laboral/_modelo";

const PUNTOS = [
  "Todos los rubros juntos, cada uno desde su fecha",
  "La tabla de índices del INDEC mes a mes, con la fuente",
  "Carátula del expediente y espacio para firma, en A4",
];

export function CreditoInformeCTA({ r, monto, precio }: { r: ResultadoCredito; monto: number; precio: number }) {
  return (
    <section
      data-oferta={SLUG_INFORME}
      aria-labelledby="cta-informe-credito"
      className="mt-6 rounded-[1.75rem] bg-zinc-900/[0.035] p-1.5 ring-1 ring-zinc-900/5"
    >
      <div className="grid gap-6 overflow-hidden rounded-[calc(1.75rem-0.375rem)] bg-white p-5 shadow-[var(--shadow-apoyo)] sm:grid-cols-[1fr_13rem] sm:items-center sm:p-6">
        <div>
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-emerald-700">Liquidación para presentar</p>
          <h2 id="cta-informe-credito" className="mt-1.5 text-xl font-bold tracking-tight text-zinc-900">
            Pasá esta cuenta a una liquidación completa
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-zinc-600">
            {PUNTOS.map((p) => (
              <li key={p} className="flex gap-2">
                <svg viewBox="0 0 20 20" fill="none" aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-600">
                  <path d="m4.5 10.5 3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-5">
            <ComprarDesdeResultado
              producto={SLUG_INFORME}
              precio={precio}
              rutaLanding={RUTA_LANDING_INFORME}
              desde="actualizacion-creditos-laborales"
              etiqueta="Quiero mi liquidación"
            />
          </div>
        </div>
        <div className="mx-auto w-full max-w-[13rem] sm:rotate-[1.5deg]">
          <InformeCreditoMiniatura r={r} monto={monto} />
        </div>
      </div>
    </section>
  );
}
