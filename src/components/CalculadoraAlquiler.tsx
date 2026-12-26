"use client";

import { useEffect, useMemo, useState } from "react";
import { formatARS, formatPct, parseMonto, errorMonto, primerError } from "@/lib/formato";
import { ErrorCalculo } from "@/components/ErrorCalculo";
import { OpcionesRadio } from "@/components/OpcionesRadio";
import {
  ajustesAlquiler,
  inflacionEntre,
  nombreMes,
  nombrePeriodo,
  sumarMeses,
  ULTIMO_PERIODO,
  type Periodo,
} from "@/lib/inflacion";
import { IPC_DIA_PUBLICACION, PERIODICIDADES_ALQUILER } from "@/data/inflacion";
import { SelectorPeriodo } from "@/components/SelectorPeriodo";
import { CompartirWhatsApp } from "@/components/CompartirWhatsApp";
import { AlquilerPlanillaCTA, type OfertaAlquileres } from "@/components/AlquilerPlanillaCTA";
import { olvidarDatosCompra, recordarDatosCompra } from "@/lib/prefill/cliente";
import { prefill } from "@/lib/prefill/alquileres";

// El índice base es el del mes anterior al inicio → el contrato más viejo simulable
// arranca en enero 2017; el más nuevo, un mes después del último IPC publicado.
const INICIO_MIN: Periodo = "2017-01";
const INICIO_MAX: Periodo = sumarMeses(ULTIMO_PERIODO, 1);

// El último mes que ya tiene su aumento: se calcula con el IPC hasta el mes anterior.
const ULTIMO_AJUSTE: Periodo = sumarMeses(ULTIMO_PERIODO, 1);
const AUMENTOS_DEL_MES = PERIODICIDADES_ALQUILER.map((cada) => ({
  cada,
  pct: inflacionEntre(sumarMeses(ULTIMO_PERIODO, -cada), ULTIMO_PERIODO) ?? 0,
}));

export function CalculadoraAlquiler({ oferta }: { oferta?: OfertaAlquileres }) {
  const [alquilerInput, setAlquilerInput] = useState("");
  const [inicio, setInicio] = useState<Periodo>(sumarMeses(ULTIMO_PERIODO, -11));
  const [cadaMeses, setCadaMeses] = useState<number>(3);
  const [tocado, setTocado] = useState(false);

  const alquilerInicial = useMemo(() => parseMonto(alquilerInput), [alquilerInput]);
  const resultado = useMemo(
    () =>
      alquilerInicial > 0
        ? ajustesAlquiler({ alquilerInicial, periodoInicio: inicio, cadaMeses })
        : null,
    [alquilerInicial, inicio, cadaMeses]
  );

  // Lo que cargó la persona viaja con la compra y precarga «Contrato 1» de la planilla. Pasa por el
  // mismo `validar` que el servidor: lo que él descartaría no se ofrece como «ya cargado».
  const datosCompra = useMemo(
    () => (resultado ? prefill.validar({ alquilerInicial, inicio, cadaMeses }) : null),
    [resultado, alquilerInicial, inicio, cadaMeses]
  );
  useEffect(() => {
    if (datosCompra) recordarDatosCompra("planilla-alquileres", datosCompra);
    else if (tocado) olvidarDatosCompra("planilla-alquileres");
  }, [tocado, datosCompra]);

  const error = primerError({
    "Alquiler inicial": errorMonto(alquilerInput),
  });

  // Los porcentajes no dependen del monto: con $ 100 alcanza para saber cuánto sube.
  const sinMonto = useMemo(
    () => (alquilerInicial > 0 ? null : ajustesAlquiler({ alquilerInicial: 100, periodoInicio: inicio, cadaMeses })),
    [alquilerInicial, inicio, cadaMeses]
  );
  const ultimo = sinMonto?.ajustes.at(-1);

  return (
    <div className="space-y-6">
      <div onChange={() => setTocado(true)} className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="alquiler-inicial" className="block text-sm font-semibold text-zinc-800">
                ¿Cuál es el alquiler inicial del contrato?
              </label>
              <div className="relative mt-2">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-zinc-400">
                  $
                </span>
                <input
                  id="alquiler-inicial"
                  inputMode="numeric"
                  placeholder="Ej: 500.000"
                  value={alquilerInput}
                  onChange={(e) => setAlquilerInput(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 py-2.5 pl-7 pr-3 text-lg font-medium text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
                />
              </div>
            </div>
            <div>
              <label htmlFor="inicio-alq" className="block text-sm font-semibold text-zinc-800">
                ¿Cuándo empezó el contrato?
              </label>
              <p className="mt-0.5 text-xs text-zinc-500">
                El primer mes en que pagaste el valor inicial.
              </p>
              <div className="mt-2">
                <SelectorPeriodo
                  id="inicio-alq"
                  value={inicio}
                  onChange={setInicio}
                  min={INICIO_MIN}
                  max={INICIO_MAX}
                />
              </div>
            </div>
          </div>

          <OpcionesRadio
            nombre="cada-cuanto"
            titulo="¿Cada cuánto se ajusta?"
            valor={String(cadaMeses)}
            alCambiar={(v) => setCadaMeses(Number(v))}
            columnas="grid-cols-2 sm:grid-cols-4"
            opciones={PERIODICIDADES_ALQUILER.map((n) => ({ valor: String(n), etiqueta: `Cada ${n} meses` }))}
          />
        </div>

        {error ? (
          <ErrorCalculo mensaje={error} />
        ) : sinMonto ? (
          <div className="mt-6 space-y-5 border-t border-zinc-100 pt-5" aria-live="polite">
            <div>
              <p className="text-sm text-zinc-500">
                {ultimo ? `Tu último aumento, desde ${nombrePeriodo(ultimo.periodoEfecto)}` : "Tu primer aumento"}
              </p>
              <p className="text-3xl font-bold text-emerald-700 sm:text-4xl">
                {ultimo
                  ? `+${formatPct(ultimo.variacionPct, 1)}`
                  : sinMonto.proximo && nombrePeriodo(sinMonto.proximo.periodoEfecto)}
              </p>
              <p className="mt-1 text-sm text-zinc-600">
                {ultimo && sinMonto.proximo && <>El próximo es en {nombrePeriodo(sinMonto.proximo.periodoEfecto)}. </>}
                Poné el alquiler y te mostramos cuánto queda en pesos, aumento por aumento.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-zinc-800">
                El aumento que toca en {nombrePeriodo(ULTIMO_AJUSTE)}, según cada cuánto se ajusta
              </h3>
              <dl className="mt-2 grid grid-cols-2 gap-x-6 text-sm sm:grid-cols-4">
                {AUMENTOS_DEL_MES.map((a) => (
                  <div key={a.cada} className="flex items-baseline justify-between gap-2 border-b border-zinc-200 py-1.5 sm:block">
                    <dt className="text-zinc-500">{a.cada} meses</dt>
                    <dd className="font-semibold tabular-nums text-zinc-900">+{formatPct(a.pct, 1)}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-xs text-zinc-500">
                Con el IPC del INDEC hasta {nombrePeriodo(ULTIMO_PERIODO)}, el último publicado.
              </p>
            </div>
          </div>
        ) : resultado && (
          <div className="mt-6 space-y-5 border-t border-zinc-100 pt-5" aria-live="polite">
            <div>
              <p className="text-sm text-zinc-500">
                Alquiler vigente desde {nombrePeriodo(resultado.vigenteDesde)}
              </p>
              <p className="text-3xl font-bold text-emerald-700 sm:text-4xl">
                {formatARS(resultado.alquilerVigente, 0)}
              </p>
              {resultado.ajustes.length > 0 && (
                <p className="mt-1 text-sm text-zinc-600">
                  Subió{" "}
                  <strong>
                    {formatPct((resultado.alquilerVigente / alquilerInicial - 1) * 100, 1)}
                  </strong>{" "}
                  desde el inicio del contrato, en {resultado.ajustes.length}{" "}
                  {resultado.ajustes.length === 1 ? "ajuste" : "ajustes"}.
                </p>
              )}
            </div>

            {oferta && (
              <a
                href="#planilla-alquileres"
                data-evento="cta_compra"
                data-producto="planilla-alquileres"
                data-ubicacion="resultado-arriba"
                className="group flex items-center justify-between gap-4 rounded-xl bg-emerald-50 px-4 py-3 ring-1 ring-emerald-200 transition-colors duration-200 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                <span className="min-w-0 text-sm leading-snug text-emerald-900">
                  <strong className="block font-semibold">¿Sos el propietario? Llevá este contrato en una planilla</strong>
                  Te avisa cada aumento y te arma el recibo del mes · {formatARS(oferta.precio, 0)}, pago único
                </span>
                <span className="shrink-0 text-sm font-semibold text-emerald-800">
                  Verla{" "}
                  <span aria-hidden className="inline-block transition-transform duration-200 group-hover:translate-y-0.5">
                    ↓
                  </span>
                </span>
              </a>
            )}

            {resultado.ajustes.length > 0 ? (
              <div className="max-h-72 overflow-y-auto rounded-lg border border-zinc-200">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-zinc-50 text-left text-zinc-700">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Rige desde</th>
                      <th className="px-3 py-2 font-semibold">IPC del período</th>
                      <th className="px-3 py-2 text-right font-semibold">Nuevo alquiler</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-zinc-100">
                      <td className="px-3 py-1.5 text-zinc-600">{nombrePeriodo(inicio)}</td>
                      <td className="px-3 py-1.5 text-zinc-400">Valor inicial</td>
                      <td className="px-3 py-1.5 text-right font-medium text-zinc-900">
                        {formatARS(alquilerInicial, 0)}
                      </td>
                    </tr>
                    {resultado.ajustes.map((a) => (
                      <tr key={a.n} className="border-t border-zinc-100">
                        <td className="px-3 py-1.5 text-zinc-600">
                          {nombrePeriodo(a.periodoEfecto)}
                        </td>
                        <td className="px-3 py-1.5 text-emerald-700">
                          +{formatPct(a.variacionPct, 1)}
                        </td>
                        <td className="px-3 py-1.5 text-right font-medium text-zinc-900">
                          {formatARS(a.alquilerNuevo, 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-zinc-600">
                Tu contrato todavía no llegó al primer ajuste: seguís pagando el valor inicial.
              </p>
            )}

            {resultado.proximo && (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                <p className="font-semibold text-zinc-900">
                  Próximo ajuste: {nombrePeriodo(resultado.proximo.periodoEfecto)}
                </p>
                <p className="mt-1.5 text-sm text-zinc-600">
                  Se calcula con el IPC hasta{" "}
                  {nombrePeriodo(sumarMeses(resultado.proximo.periodoEfecto, -1))}, y el INDEC
                  publica cada dato {IPC_DIA_PUBLICACION} del mes siguiente (falta desde{" "}
                  {nombreMes(resultado.proximo.esperandoIpcDe)}).
                  {resultado.proximo.estimado && (
                    <>
                      {" "}
                      Si la inflación siguiera en{" "}
                      {formatPct(resultado.proximo.estimado.mensualUsadaPct, 1)} mensual (el último
                      dato), el ajuste rondaría{" "}
                      <strong>+{formatPct(resultado.proximo.estimado.variacionPct, 1)}</strong> y tu
                      alquiler pasaría a{" "}
                      <strong>~{formatARS(resultado.proximo.estimado.alquilerNuevo, 0)}</strong>. Es
                      una estimación, no el número final.
                    </>
                  )}
                </p>
              </div>
            )}

            <CompartirWhatsApp
              mensaje={`Ajuste de alquiler por IPC: desde ${nombrePeriodo(resultado.vigenteDesde)} el alquiler queda en ${formatARS(resultado.alquilerVigente, 0)}${resultado.proximo ? `. Próximo ajuste: ${nombrePeriodo(resultado.proximo.periodoEfecto)}` : ""}.`}
              path="/inflacion/alquiler"
              campania="alquiler"
            />

            <p className="text-xs text-zinc-400">
              Convención: cada ajuste aplica la variación del IPC de los {cadaMeses} meses
              calendario completos anteriores al mes del ajuste. La letra de tu contrato manda: si
              indica otro índice (por ejemplo ICL) u otra forma de tomar los meses, el número exacto
              puede diferir. No es asesoramiento legal.
            </p>
          </div>
        )}
      </div>

      {resultado && oferta && (
        <AlquilerPlanillaCTA
          oferta={oferta}
          resultado={resultado}
          inicio={inicio}
          cadaMeses={cadaMeses}
          cargado={datosCompra !== null}
        />
      )}
    </div>
  );
}
