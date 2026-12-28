"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ANTIGUEDAD,
  escalaVigente,
  JORNADA,
  maxAniosAntiguedad,
  vigenciaCasas,
  ZONA_DESFAVORABLE,
} from "@/data/casas-particulares";
import { calcularCasasParticulares, categoriaPorId, type Modalidad } from "@/lib/casas-particulares";
import { formatARS, primerError, errorCantidad, parseDecimal } from "@/lib/formato";
import { ErrorCalculo } from "@/components/ErrorCalculo";
import { OpcionesRadio } from "@/components/OpcionesRadio";
import { AtajoOferta } from "@/components/oferta/AtajoOferta";
import { OfertaPlanilla } from "@/components/OfertaPlanilla";
import { LiquidadorCTA } from "@/components/liquidador/LiquidadorCTA";
import { hojaCasas } from "@/components/oferta/hojas";
import { prefill } from "@/lib/prefill/casas";
import { olvidarDatosCompra, recordarDatosCompra } from "@/lib/prefill/cliente";
import type { DatosOferta } from "@/lib/oferta";
import { hoyAR } from "@/lib/hoy";

// En casas particulares el aguinaldo se paga con el sueldo de junio y con el de diciembre
// (Ley 26.844, art. 27). En esos meses y el anterior es la cuenta que el empleador tiene encima:
// la oferta lo pone primero. Fuera de temporada queda al final, como estaba.
function aguinaldoQueViene(hoy: string): "junio" | "diciembre" | null {
  const mes = Number(hoy.slice(5, 7));
  if (mes === 5 || mes === 6) return "junio";
  if (mes === 11 || mes === 12) return "diciembre";
  return null;
}

const TONOS = {
  ok: "border-emerald-200 bg-emerald-50/70 text-emerald-900",
  atencion: "border-amber-200 bg-amber-50/70 text-amber-900",
  bloqueante: "border-rose-200 bg-rose-50/70 text-rose-900",
} as const;

export function CalculadoraCasasParticulares({ oferta }: { oferta?: DatosOferta }) {
  const [categoriaId, setCategoriaId] = useState("tareas-generales");
  const [modalidad, setModalidad] = useState<Modalidad>("con-retiro");
  const [horasSemanales, setHorasSemanales] = useState(24);
  const [horasTexto, setHorasTexto] = useState("24");
  const horasAlEntrar = useRef("24");
  const [zona, setZona] = useState(false);
  const [extrasComunes, setExtrasComunes] = useState("");
  const [extrasFinde, setExtrasFinde] = useState("");
  const [anios, setAnios] = useState("");
  const [tocado, setTocado] = useState(false);
  const aguinaldo = aguinaldoQueViene(hoyAR());

  const categoria = categoriaPorId(categoriaId);
  const soloSinRetiro = categoria?.horaConRetiro === null;
  const modalidadEfectiva: Modalidad = soloSinRetiro ? "sin-retiro" : modalidad;

  // Mientras se borra y se vuelve a escribir, la cuenta sigue con las últimas horas válidas.
  const escribirHoras = (texto: string) => {
    setHorasTexto(texto);
    const n = parseDecimal(texto);
    if (n >= 1 && n <= JORNADA.horasSemanales) setHorasSemanales(n);
  };
  const horasDeMas = parseDecimal(horasTexto) > JORNADA.horasSemanales;

  const error = horasDeMas
    ? `La jornada máxima son ${JORNADA.horasSemanales} horas por semana. Las que pasan de ahí cargalas como horas extras del mes.`
    : primerError({
        "Horas extras de día común": errorCantidad(extrasComunes),
        "Horas extras de sábado, domingo o feriado": errorCantidad(extrasFinde),
        "Años de antigüedad": errorCantidad(anios, 60),
      });
  const aniosAntiguedad = Math.floor(parseDecimal(anios));
  const horasExtras = parseDecimal(extrasComunes) + parseDecimal(extrasFinde);
  const sumados = [
    aniosAntiguedad > 0 && `${aniosAntiguedad} ${aniosAntiguedad === 1 ? "año" : "años"}`,
    zona && `zona +${ZONA_DESFAVORABLE.porcentaje}%`,
    horasExtras > 0 && `${horasExtras.toLocaleString("es-AR")} ${horasExtras === 1 ? "hora extra" : "horas extras"}`,
  ].filter(Boolean);
  const topeAnios = maxAniosAntiguedad(vigenciaCasas().periodo);

  const res = useMemo(
    () =>
      calcularCasasParticulares({
        categoriaId,
        modalidad: modalidadEfectiva,
        horasSemanales,
        zonaDesfavorable: zona,
        horasExtrasComunes: parseDecimal(extrasComunes),
        horasExtrasFinDeSemana: parseDecimal(extrasFinde),
        aniosAntiguedad,
      }),
    [categoriaId, modalidadEfectiva, horasSemanales, zona, extrasComunes, extrasFinde, aniosAntiguedad],
  );

  // Lo mismo que se ve acá viaja con la compra y se escribe en la planilla que se descarga. El mes
  // es el de la escala que esta página liquida (el vigente al build).
  const datosCompra = useMemo(
    () =>
      res
        ? prefill.validar({
            mesId: vigenciaCasas().periodo,
            categoriaId,
            modalidad: modalidadEfectiva,
            horasSemanales,
            zonaDesfavorable: zona,
            extrasComunes: parseDecimal(extrasComunes),
            extrasFinDeSemana: parseDecimal(extrasFinde),
            aniosAntiguedad,
          })
        : null,
    [res, categoriaId, modalidadEfectiva, horasSemanales, zona, extrasComunes, extrasFinde, aniosAntiguedad],
  );
  // Sólo después de que la persona tocó algo: los valores por defecto no son «tus datos», y la
  // compra no tiene por qué salir con ellos. Un caso que la planilla no aceptaría borra el anterior.
  useEffect(() => {
    if (!tocado) return;
    if (datosCompra) recordarDatosCompra("planilla-casas-particulares", datosCompra);
    else olvidarDatosCompra("planilla-casas-particulares");
  }, [tocado, datosCompra]);
  const previa = useMemo(
    () => (oferta && datosCompra ? hojaCasas(oferta.archivo, datosCompra) : null),
    [oferta, datosCompra],
  );

  return (
    <div className="space-y-6">
      <div onChange={() => setTocado(true)} className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="cat" className="block text-sm font-semibold text-zinc-800">
              ¿Qué tareas hace?
            </label>
            <p className="mt-0.5 text-xs text-zinc-500">
              Si hace tareas de más de una categoría, corresponde la principal que desempeñe con
              habitualidad.
            </p>
            <select
              id="cat"
              value={categoriaId}
              onChange={(e) => setCategoriaId(e.target.value)}
              className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-lg font-medium text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
            >
              {escalaVigente().map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
            {categoria && <p className="mt-2 text-xs text-zinc-500">{categoria.tareas}</p>}
          </div>

          <div>
            <OpcionesRadio
              nombre="modalidad"
              titulo="Modalidad"
              ayuda="«Sin retiro» es cuando vive en la casa donde trabaja."
              valor={modalidadEfectiva}
              alCambiar={setModalidad}
              opciones={[
                { valor: "con-retiro", etiqueta: "Con retiro", deshabilitada: soloSinRetiro },
                { valor: "sin-retiro", etiqueta: "Sin retiro" },
              ]}
            />
            {soloSinRetiro && (
              <p className="mt-1.5 text-xs text-amber-700">
                La categoría de caseros existe sólo sin retiro: por definición vive en la vivienda que
                cuida.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="hs" className="block text-sm font-semibold text-zinc-800">
              Horas por semana
            </label>
            <p id="hs-ayuda" className="mt-0.5 text-xs text-zinc-500">
              Las que trabaja en esa casa. La jornada completa son {JORNADA.horasSemanales}.
            </p>
            <div className="mt-2 flex items-center gap-4">
              <input
                id="hs"
                inputMode="decimal"
                aria-describedby="hs-ayuda"
                value={horasTexto}
                onChange={(e) => escribirHoras(e.target.value)}
                onFocus={() => {
                  horasAlEntrar.current = horasTexto;
                }}
                onBlur={() => {
                  if (!(parseDecimal(horasTexto) >= 1)) escribirHoras(horasAlEntrar.current);
                }}
                className="h-11 w-20 shrink-0 rounded-lg border border-zinc-300 px-3 text-center text-lg font-medium text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
              />
              {/* Es el mismo dato que el campo: fuera del link compartido, o al abrirlo redondea las medias horas. */}
              <input
                data-sin-herramientas
                type="range"
                aria-label="Horas por semana"
                min={1}
                max={JORNADA.horasSemanales}
                value={horasSemanales}
                onChange={(e) => escribirHoras(e.target.value)}
                className="h-11 min-w-0 flex-1 accent-emerald-600"
              />
            </div>
          </div>

          <details className="group rounded-lg border border-zinc-200 bg-zinc-50/70 sm:col-span-2">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0">
                <span className="font-semibold text-zinc-800">Antigüedad, zona y horas extras</span>{" "}
                <span className={sumados.length ? "font-medium text-emerald-700" : "text-zinc-500"}>
                  {sumados.length ? sumados.join(" · ") : "(si corresponde)"}
                </span>
              </span>
              <svg aria-hidden viewBox="0 0 20 20" className="size-4 shrink-0 text-zinc-400 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <div className="grid gap-5 border-t border-zinc-200 px-3 pb-4 pt-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="ant" className="block text-sm font-semibold text-zinc-800">
                  Años completos de antigüedad
                </label>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Suma {ANTIGUEDAD.porcentajePorAnio}% del básico por año. Se cuentan desde el{" "}
                  {ANTIGUEDAD.cuentaDesdeTexto}, aunque haya entrado antes: hoy el máximo es {topeAnios}{" "}
                  {topeAnios === 1 ? "año" : "años"}.
                </p>
                <input
                  id="ant"
                  inputMode="numeric"
                  placeholder="0"
                  value={anios}
                  onChange={(e) => setAnios(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 sm:w-40"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 bg-white p-3 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={zona}
                  onChange={(e) => setZona(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-emerald-600"
                />
                <span className="text-sm text-zinc-700">
                  <strong className="text-zinc-900">Trabaja en zona desfavorable</strong>{" "}
                  <span className="text-zinc-500">
                    ({ZONA_DESFAVORABLE.provincias.join(", ")} o el partido de{" "}
                    {ZONA_DESFAVORABLE.partidoBonaerense}): suma {ZONA_DESFAVORABLE.porcentaje}%.
                  </span>
                </span>
              </label>

              <div>
                <label htmlFor="ex1" className="block text-sm font-semibold text-zinc-800">
                  Horas extras del mes <span className="font-normal text-zinc-500">(día común)</span>
                </label>
                <input
                  id="ex1"
                  inputMode="numeric"
                  placeholder="0"
                  value={extrasComunes}
                  onChange={(e) => setExtrasComunes(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
                />
              </div>

              <div>
                <label htmlFor="ex2" className="block text-sm font-semibold text-zinc-800">
                  Horas extras <span className="font-normal text-zinc-500">(sáb. 13h+, dom. o feriado)</span>
                </label>
                <input
                  id="ex2"
                  inputMode="numeric"
                  placeholder="0"
                  value={extrasFinde}
                  onChange={(e) => setExtrasFinde(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
                />
              </div>
            </div>
          </details>
        </div>

        {error ? (
          <ErrorCalculo mensaje={error} />
        ) : res && (
          <div className="mt-6 rounded-xl border border-zinc-200 bg-zinc-50 p-5" aria-live="polite">
            <p className="text-sm text-zinc-600">
              Mínimo legal del mes · {vigenciaCasas().vigenteEn}
            </p>
            <p className="mt-1 text-3xl font-bold tracking-tight text-zinc-900">
              {formatARS(res.total, 0)}
            </p>
            <p className="mt-1 text-sm text-zinc-600">
              {res.categoria.nombre} · {res.modalidad === "con-retiro" ? "con retiro" : "sin retiro"} ·{" "}
              {horasSemanales.toLocaleString("es-AR")} h por semana
            </p>

            {oferta && previa && (
              <div className="mt-4">
                <AtajoOferta slug="planilla-casas-particulares" pregunta="¿Le pagás todos los meses?" respuesta="La planilla hace la cuenta, el aguinaldo y el recibo para firmar." />
              </div>
            )}

            <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <div className="flex justify-between border-b border-zinc-200 pb-1.5">
                <dt className="text-zinc-600">Valor hora</dt>
                <dd className="font-medium text-zinc-900">{formatARS(res.valorHora, 2)}</dd>
              </div>
              <div className="flex justify-between border-b border-zinc-200 pb-1.5">
                <dt className="text-zinc-600">Horas del mes</dt>
                <dd className="font-medium text-zinc-900">{res.horasMensuales.toLocaleString("es-AR", { maximumFractionDigits: 1 })} h</dd>
              </div>
              <div className="flex justify-between border-b border-zinc-200 pb-1.5">
                <dt className="text-zinc-600">Por las horas trabajadas</dt>
                <dd className="font-medium text-zinc-900">{formatARS(res.porHoras, 0)}</dd>
              </div>
              <div className="flex justify-between border-b border-zinc-200 pb-1.5">
                <dt className="text-zinc-600">Mínimo mensual (jornada completa)</dt>
                <dd className="font-medium text-zinc-900">{formatARS(res.minimoMensual, 0)}</dd>
              </div>
              {res.adicionalAntiguedad > 0 && (
                <div className="flex justify-between border-b border-zinc-200 pb-1.5">
                  <dt className="text-zinc-600">
                    Antigüedad ({res.aniosAntiguedad} {res.aniosAntiguedad === 1 ? "año" : "años"})
                  </dt>
                  <dd className="font-medium text-zinc-900">{formatARS(res.adicionalAntiguedad, 0)}</dd>
                </div>
              )}
              {res.extrasComunes > 0 && (
                <div className="flex justify-between border-b border-zinc-200 pb-1.5">
                  <dt className="text-zinc-600">Extras al 50%</dt>
                  <dd className="font-medium text-zinc-900">{formatARS(res.extrasComunes, 0)}</dd>
                </div>
              )}
              {res.extrasFinDeSemana > 0 && (
                <div className="flex justify-between border-b border-zinc-200 pb-1.5">
                  <dt className="text-zinc-600">Extras al 100%</dt>
                  <dd className="font-medium text-zinc-900">{formatARS(res.extrasFinDeSemana, 0)}</dd>
                </div>
              )}
              {res.adicionalZona > 0 && (
                <div className="flex justify-between border-b border-zinc-200 pb-1.5">
                  <dt className="text-zinc-600">Incluye zona desfavorable</dt>
                  <dd className="font-medium text-emerald-700">+{formatARS(res.adicionalZona, 0)}</dd>
                </div>
              )}
              <div className="flex justify-between border-b border-zinc-200 pb-1.5 sm:col-span-2">
                <dt className="text-zinc-600">Aguinaldo que genera este mes (si es el mayor del semestre)</dt>
                <dd className="font-semibold text-zinc-900">{formatARS(res.aguinaldoEstimado, 0)}</dd>
              </div>
            </dl>

            {res.avisos.length > 0 && (
              <ul className="mt-4 space-y-2">
                {res.avisos.map((a, i) => (
                  <li key={i} className={`rounded-lg border px-3 py-2 text-sm ${TONOS[a.tono]}`}>
                    {a.texto}
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-4 text-xs text-zinc-500">
              Escala oficial de la {vigenciaCasas().resolucion} ({vigenciaCasas().boletinOficial}), vigente desde{" "}
              {vigenciaCasas().desde}.
              {vigenciaCasas().sinEscalaNueva
                ? ` Todavía no salió la de ${vigenciaCasas().vigenteEn}: se paga ésta hasta que haya otra.`
                : ""}{" "}
              Las horas mensuales salen de multiplicar las semanales por 52/12, el
              promedio real de semanas por mes.
            </p>
          </div>
        )}
      </div>

      {oferta && previa && (
        <OfertaPlanilla
          producto={oferta}
          desde="empleada-domestica"
          hoja={previa.hoja}
          titulo="El sueldo, el recibo y lo de ARCA, en una planilla"
          bajada={
            <>
              Además de los {formatARS(previa.resumen.bruto, 0)} de sueldo, este mes le pagás{" "}
              <strong className="font-semibold text-zinc-800">{formatARS(previa.resumen.arca, 0)} a ARCA</strong>: el
              costo total es de {formatARS(previa.resumen.costo, 0)}. La planilla te llega con este caso ya cargado
              y te arma el recibo para firmar.
            </>
          }
          incluye={[
            ...(aguinaldo
              ? [
                  {
                    titulo: `El aguinaldo de ${aguinaldo}, ya calculado`,
                    texto:
                      "Anotás lo que le pagaste cada mes y te da el aguinaldo: la mitad del mejor sueldo del semestre. También los días de vacaciones.",
                  },
                ]
              : []),
            {
              titulo: "Recibo de sueldo listo para imprimir",
              texto: "Se completa solo con el mes liquidado. Lo imprimís por duplicado y cada parte firma su copia.",
            },
            {
              titulo: "Lo que le pagás a ARCA, cada mes",
              texto:
                previa.resumen.faltaObraSocial > 0
                  ? `Aportes, contribuciones y ART según sus horas. Con menos de 16 por semana, también cuánto falta para que tenga obra social (en este caso, ${formatARS(previa.resumen.faltaObraSocial, 0)}).`
                  : "Aportes, contribuciones y ART según las horas que trabaja, y el costo total del mes.",
            },
            ...(aguinaldo
              ? []
              : [
                  {
                    titulo: "Aguinaldo y vacaciones del año",
                    texto:
                      "Anotás lo que pagaste cada mes y te calcula el aguinaldo de junio y diciembre y los días de vacaciones.",
                  },
                ]),
          ]}
        />
      )}

      {!error && res && (
        <LiquidadorCTA
          desde="empleada-domestica"
          prefill={{ categoria: categoriaId, modalidad: modalidadEfectiva, horas: horasSemanales, zona }}
        />
      )}
    </div>
  );
}
