import { ComprarDesdeResultado } from "@/components/compra/ComprarDesdeResultado";
import { DIAS_LIBERACION_EMPLEADOR } from "@/data/muerte-trabajador";
import { formatARS } from "@/lib/formato";
import type { ResultadoMuerte } from "@/lib/muerte-trabajador";
import { SLUG_INFORME } from "@/app/(ar)/informes/indemnizacion/_modelo";

// La oferta de /indemnizacion-por-fallecimiento: el mismo informe de liquidación final, en su modo
// fallecimiento (art. 248 en vez de despido; DocumentoFallecimiento.tsx).
//
// QUIÉN LA VE: alguien de la familia del trabajador. Puede llegar con el caso ya cargado o no haber
// tocado el formulario todavía, y las dos son visitas que cuentan.
// No se le vende el número (lo tiene gratis): se le vende la hoja para llevarle al empleador, con
// cada rubro y su artículo, el reparto entre los que cobran, los papeles y la fecha límite de los
// 30 días. El tono es sobrio a propósito: nada de cifras gigantes ni urgencia comercial.
//
// SE MUESTRA SIEMPRE, no sólo con resultado. Hasta el 5/12/2026 esperaba `resultado && datosCompra`
// y eso la dejaba detrás del formulario: quien no carga sueldo y las dos fechas es la mayoría de las
// 52 visitas por mes, no veía que había algo a la venta, y el marcador `data-oferta` no llegaba al
// HTML del servidor, que es lo único que miran el observador de rastreo.ts (barre al cargar y a los
// 2,5 s, y no vuelve) y el smoke de post-deploy. O sea que la página figuraba como que no vende y
// no medía una sola `vista_oferta`. Es el mismo molde de /despido-de-delegado-gremial.
//
// Sin enlace a la landing: la landing muestra un despido, y el caso de esta persona no lo es.

const PUNTOS = [
  "Cada rubro con su artículo y la cuenta a la vista",
  "Quiénes cobran y cuánto le toca a cada uno",
  `Los papeles a juntar y la fecha de los ${DIAS_LIBERACION_EMPLEADOR} días`,
];

/** Las dos cifras que la oferta puede nombrar, o `null` cuando no hay ninguna que se pueda afirmar.
 *
 *  `total` es lo que corresponde en total (art. 248 + liquidación final), y es el número que la
 *  calculadora ya muestra arriba: acá se repite para que la oferta hable del caso de esta persona y
 *  no en abstracto. `porBeneficiario` es lo que le toca a cada titular **de la indemnización del
 *  art. 248**, NO del total: la liquidación final no se reparte con la regla del 248. Por eso el
 *  texto de la oferta lo atribuye siempre a esa indemnización y nunca al total, igual que el bloque
 *  de resultado de la calculadora («Cada uno cobra X de la indemnización del artículo 248»). Poner
 *  las dos cifras una al lado de la otra sin decirlo invita a dividir el total por los titulares,
 *  que da otro número. Viene en `null` del motor cuando no se cargó ningún beneficiario: ahí no se
 *  afirma ningún reparto, porque dividir por cero o inventar un titular son las dos formas de mentir.
 *
 *  Los bordes que importan, los dos probados en scripts/check_informe_fallecimiento.ts:
 *  - sin beneficiarios cargados hay `total` y no hay `porBeneficiario`;
 *  - en período de prueba no hay indemnización del 248 pero sí liquidación final, así que `total`
 *    sigue siendo un monto real y la oferta lo puede nombrar. */
export function cifrasFallecimiento(
  res: ResultadoMuerte | null,
): { total: number; porBeneficiario: number | null } | null {
  if (!res || !(res.totalGeneral > 0)) return null;
  const porBeneficiario = res.porBeneficiario !== null && res.porBeneficiario > 0 ? res.porBeneficiario : null;
  return { total: res.totalGeneral, porBeneficiario };
}

export function OfertaInformeFallecimiento({
  res,
  precio,
}: {
  /** El resultado de la calculadora, o `null` mientras no se cargaron sueldo y las dos fechas. Sin
   *  él la oferta igual se muestra, sin cifras: si esperara el resultado, quien no completa el
   *  formulario (la mayoría de las visitas) no vería nunca que hay algo a la venta. */
  res: ResultadoMuerte | null;
  precio: number;
}) {
  const cifras = cifrasFallecimiento(res);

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

        {cifras && (
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-zinc-600">
            En este caso son{" "}
            <strong className="font-semibold tabular-nums text-zinc-900">{formatARS(cifras.total, 0)}</strong>{" "}
            entre la indemnización del art. 248 y la liquidación final
            {cifras.porBeneficiario !== null ? (
              <>
                , y cada titular cobra{" "}
                <strong className="font-semibold tabular-nums text-zinc-900">
                  {formatARS(cifras.porBeneficiario, 0)}
                </strong>{" "}
                de esa indemnización
              </>
            ) : null}
            . El informe muestra de dónde sale cada peso.
          </p>
        )}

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

        {!cifras && (
          <p className="mt-3 text-xs leading-relaxed text-zinc-500">
            Si cargás el caso acá arriba, el informe sale con esos números. También podés cargarlos
            después de pagar: elegís «Fallecimiento» y la hoja se arma con el art. 248.
          </p>
        )}
      </div>
    </section>
  );
}
