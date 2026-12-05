import { ComprarDesdeResultado } from "@/components/compra/ComprarDesdeResultado";
import { DIAS_LIBERACION_EMPLEADOR } from "@/data/muerte-trabajador";
import { SLUG_INFORME } from "@/app/(ar)/informes/indemnizacion/_modelo";

// La oferta de /indemnizacion-por-fallecimiento: el mismo informe de liquidación final, en su modo
// fallecimiento (art. 248 en vez de despido; DocumentoFallecimiento.tsx).
//
// QUIÉN LA VE: alguien de la familia que acaba de cargar el caso y ya tiene el número en pantalla.
// No se le vende el número (lo tiene gratis): se le vende la hoja para llevarle al empleador, con
// cada rubro y su artículo, el reparto entre los que cobran, los papeles y la fecha límite de los
// 30 días. El tono es sobrio a propósito: nada de cifras gigantes ni urgencia comercial.
//
// Sin enlace a la landing: la landing muestra un despido, y el caso de esta persona no lo es.

const PUNTOS = [
  "Cada rubro con su artículo y la cuenta a la vista",
  "Quiénes cobran y cuánto le toca a cada uno",
  `Los papeles a juntar y la fecha de los ${DIAS_LIBERACION_EMPLEADOR} días`,
];

export function OfertaInformeFallecimiento({ precio }: { precio: number }) {
  return (
    <section
      data-oferta={SLUG_INFORME}
      aria-labelledby="cta-informe-fallecimiento"
      className="mt-6 rounded-[1.75rem] bg-zinc-900/[0.035] p-1.5 ring-1 ring-zinc-900/5"
    >
      <div className="overflow-hidden rounded-[calc(1.75rem-0.375rem)] bg-white p-5 shadow-[var(--shadow-apoyo)] sm:p-6">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-emerald-700">
          Informe para presentar
        </p>
        <h2 id="cta-informe-fallecimiento" className="mt-1.5 text-xl font-bold tracking-tight text-zinc-900">
          Esta cuenta, en una hoja para llevarle al empleador
        </h2>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-zinc-600">
          El empleador queda liberado si paga dentro de los {DIAS_LIBERACION_EMPLEADOR} días con los papeles que tiene. El
          informe deja por escrito qué corresponde según la ley y lo compara con lo que les ofrezcan.
        </p>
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
            rutaLanding={null}
            desde="indemnizacion-por-fallecimiento"
            etiqueta="Quiero el informe"
          />
        </div>
      </div>
    </section>
  );
}
