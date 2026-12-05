import { fechaLarga } from "@/lib/hoy";
import { MESES_PERIODO_PRUEBA } from "@/data/indemnizacion";
import {
  BENEFICIARIOS_PRIMER_GRUPO,
  DIAS_LIBERACION_EMPLEADOR,
  MUERTE_FUENTES,
  MUERTE_TEXTOS,
  VIGENCIA_REFORMA,
  VIGENCIA_REFORMA_ISO,
} from "@/data/muerte-trabajador";
import type { Datos } from "@/lib/prefill/indemnizacion";
import { fuenteInforme } from "@/components/InformeCuotaFuente";
import { textoAntiguedad, type Comparacion, type Informe } from "@/app/(ar)/informes/indemnizacion/_modelo";
import { Diferencia, Lista, PERSONALES_VACIOS, SERIF, Seccion, TablaRubros, ars, type PersonalesInforme } from "./Documento";

// La versión del informe para la familia de un trabajador que murió. Va aparte del documento de
// despido a propósito: comparten la hoja y la cuenta, pero casi todo lo que el de despido explica
// (preaviso, SECLO, seguro de desempleo, «antes de firmar tu despido») acá sería falso o fuera de
// lugar. Cada afirmación legal sale de src/data/muerte-trabajador.ts, el mismo texto verificado que
// publica /indemnizacion-por-fallecimiento.

export function InformeFallecimientoDocumento({
  datos,
  informe,
  comparacion = null,
  personales = PERSONALES_VACIOS,
  numero,
  emitido,
}: {
  datos: Datos;
  informe: Informe;
  comparacion?: Comparacion | null;
  personales?: PersonalesInforme;
  numero?: string | null;
  emitido?: string | null;
}) {
  const m = informe.muerte!;
  const trabajador = personales.trabajador.trim();
  const empresa = personales.empresa.trim();
  const indem = informe.rubros.filter((x) => x.grupo === "indemnizacion");
  const liq = informe.rubros.filter((x) => x.grupo === "liquidacion");
  const textoViejo = datos.despido < VIGENCIA_REFORMA_ISO;
  const b = m.beneficiarios;
  let n = 0;
  const sig = () => ++n;

  return (
    <article
      className={`${fuenteInforme.variable} inf-doc relative bg-white text-zinc-800 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]`}
      aria-label="Informe de indemnización por fallecimiento del trabajador"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex items-center gap-2.5">
          <svg viewBox="0 0 32 32" aria-hidden className="size-8 shrink-0">
            <rect width="32" height="32" rx="8" fill="#059669" />
            <rect x="8.5" y="11" width="15" height="3.6" rx="1.8" fill="#fff" />
            <rect x="8.5" y="17.4" width="15" height="3.6" rx="1.8" fill="#ecfdf5" />
          </svg>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-zinc-900">CalculAR</p>
            <p className="text-xs text-zinc-500">calcular.ar</p>
          </div>
        </div>
        <dl className="text-right text-xs leading-relaxed text-zinc-500">
          <div>
            <dt className="inline">{numero ? "Informe N.º " : ""}</dt>
            <dd className="inline font-medium tabular-nums text-zinc-800">{numero ?? "Vista previa"}</dd>
          </div>
          {emitido ? (
            <div>
              <dt className="inline">Emitido el </dt>
              <dd className="inline text-zinc-800">{fechaLarga(emitido)}</dd>
            </div>
          ) : null}
        </dl>
      </div>

      <header className="mt-8 print:mt-6">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-emerald-700">Informe de referencia</p>
        <h1 className={`${SERIF} mt-2 text-[2.1rem] font-normal leading-[1.05] tracking-[-0.02em] text-zinc-900 [font-variation-settings:'opsz'_72] sm:text-[2.6rem] print:text-[26pt]`}>
          Indemnización por fallecimiento del trabajador
        </h1>
        <p className={`${SERIF} mt-1.5 text-lg italic text-zinc-600 print:text-[12pt]`}>
          Lo que el empleador le debe a la familia, rubro por rubro
        </p>
      </header>

      <div className="inf-seccion mt-7 grid gap-px overflow-hidden rounded-xl bg-zinc-200 ring-1 ring-zinc-200 sm:grid-cols-[1.35fr_1fr]">
        <div className="bg-emerald-50/70 p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-800">Lo que surge de la ley</p>
          <p className={`${SERIF} mt-2 text-[2.6rem] leading-none tracking-[-0.02em] text-zinc-900 tabular-nums print:text-[30pt]`}>
            {ars(informe.total)}
          </p>
          <p className="mt-2 text-sm text-zinc-600">
            {m.enPeriodoPrueba
              ? "Liquidación final: el contrato estaba en período de prueba"
              : `Indemnización del art. 248 ${ars(informe.totalIndemnizacion)} · liquidación final ${ars(informe.totalLiquidacion)}`}
          </p>
        </div>
        <dl className="grid content-start gap-3 bg-white p-5 text-sm sm:p-6">
          <div>
            <dt className="text-xs text-zinc-500">Antigüedad</dt>
            <dd className="font-medium text-zinc-900">
              {textoAntiguedad(m.antiguedad)}
              {!m.enPeriodoPrueba ? ` · ${m.aniosComputables} ${m.aniosComputables === 1 ? "año computable" : "años computables"}` : ""}
            </dd>
          </div>
          {b.titulares > 0 && m.porBeneficiario !== null && !m.enPeriodoPrueba ? (
            <div>
              <dt className="text-xs text-zinc-500">
                Indemnización para cada uno de los {b.titulares} {b.titulares === 1 ? "titular" : "titulares"}
              </dt>
              <dd className="font-medium tabular-nums text-zinc-900">{ars(m.porBeneficiario)}</dd>
            </div>
          ) : (
            <div>
              <dt className="text-xs text-zinc-500">Mejor remuneración mensual</dt>
              <dd className="font-medium tabular-nums text-zinc-900">{ars(m.base)}</dd>
            </div>
          )}
          {comparacion ? (
            <div>
              <dt className="text-xs text-zinc-500">Contra lo que ofrece el empleador</dt>
              <dd className="font-medium tabular-nums">
                <Diferencia n={comparacion.diferencia} />
              </dd>
            </div>
          ) : (
            <div>
              <dt className="text-xs text-zinc-500">Fallecimiento</dt>
              <dd className="text-zinc-900">{fechaLarga(datos.despido)}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="mt-8 space-y-7 print:mt-6 print:space-y-5">
        <Seccion n={sig()} titulo="Los datos del caso">
          {textoViejo ? (
            <p className="rounded-lg bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900 print:border print:border-amber-200">
              El fallecimiento es anterior al {VIGENCIA_REFORMA}, cuando entró en vigor el texto actual del art. 248. La
              nota de vigencia dice «a partir de su publicación», así que este caso se rige por el texto anterior, que
              tenía otra lista de beneficiarios y otro reparto. La cuenta del monto es la misma; quién cobra y cuánto
              cada uno, consultalo con un abogado.
            </p>
          ) : null}
          <dl className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
            {trabajador ? (
              <div>
                <dt className="text-xs text-zinc-500">Trabajador/a</dt>
                <dd className="text-zinc-900">{trabajador}</dd>
              </div>
            ) : null}
            {empresa ? (
              <div>
                <dt className="text-xs text-zinc-500">Empleador</dt>
                <dd className="text-zinc-900">{empresa}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-xs text-zinc-500">Fecha de ingreso</dt>
              <dd className="text-zinc-900">{fechaLarga(datos.ingreso)}</dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Fecha del fallecimiento</dt>
              <dd className="text-zinc-900">{fechaLarga(datos.despido)}</dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Mejor remuneración mensual, normal y habitual</dt>
              <dd className="tabular-nums text-zinc-900">{ars(datos.sueldo)} brutos</dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Tope del convenio</dt>
              <dd className="text-zinc-900">
                {datos.tope === null
                  ? "No informado: el cálculo va sin tope"
                  : `${ars(datos.tope)}${m.topeAplicado ? ` · se aplica, y la base queda en ${ars(m.baseAplicada)}` : " · el sueldo no lo supera, no se aplica"}`}
              </dd>
            </div>
          </dl>
          <p className="text-xs text-zinc-500">
            Calculado con el art. 248 de la Ley de Contrato de Trabajo (texto de la Ley 27.802). Los montos y nombres los
            cargó quien emitió este informe.
          </p>
        </Seccion>

        <Seccion n={sig()} titulo="Rubro por rubro">
          {m.enPeriodoPrueba ? (
            <p className="rounded-lg bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900 print:border print:border-amber-200">
              Con {textoAntiguedad(m.antiguedad)} de antigüedad el contrato estaba dentro del período de prueba de{" "}
              {MESES_PERIODO_PRUEBA} meses (art. 92 bis). La indemnización del art. 248 sale de la del art. 245, que se debe
              recién pasado ese período, así que da cero. La liquidación final se paga igual. Algunos convenios estiran el
              período de prueba: si el ingreso fue hace más de {MESES_PERIODO_PRUEBA} meses, revisá este punto con un abogado.
            </p>
          ) : (
            <p>
              El art. 248 manda pagar la indemnización del art. 247, que es la mitad de la del art. 245: un mes de sueldo
              por año trabajado (o fracción de más de tres meses), dividido dos. No hay preaviso ni integración del mes:
              la muerte no es un despido. La liquidación final se debe siempre.
            </p>
          )}
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="inf-tabla w-full min-w-[32rem] border-collapse text-sm print:min-w-0 print:text-[9.5pt]">
              <thead>
                <tr className="border-b border-zinc-300 text-left text-xs text-zinc-500">
                  <th scope="col" className="py-2 pr-3 font-medium">Rubro</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Cómo se calcula</th>
                  <th scope="col" className="py-2 text-right font-medium">Monto</th>
                </tr>
              </thead>
              <TablaRubros titulo="Indemnización (art. 248)" rubros={indem} subtotal={informe.totalIndemnizacion} />
              <TablaRubros titulo="Liquidación final" rubros={liq} subtotal={informe.totalLiquidacion} />
              <tfoot>
                <tr className="border-t-2 border-zinc-800">
                  <th scope="row" colSpan={2} className="py-2.5 pr-3 text-left font-semibold text-zinc-900">
                    Total que surge de la ley
                  </th>
                  <td className="py-2.5 text-right font-semibold tabular-nums text-zinc-900">{ars(informe.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          {m.topeAplicado ? (
            <p className="text-sm">
              El sueldo supera el tope del convenio, así que la base baja a {ars(m.baseAplicada)}. Por ley nunca puede quedar
              por debajo del 67% de la remuneración real (art. 245, texto Ley 27.802).
            </p>
          ) : null}
          <p className="text-xs text-zinc-500">
            Los días trabajados se calcularon con un sueldo de {ars(informe.diasMes.sueldoMes)}. Sin ese rubro, el total es{" "}
            {ars(informe.totalCalculadora)}: el mismo número que muestra la calculadora de calcular.ar.
          </p>
        </Seccion>

        <Seccion n={sig()} titulo="Quiénes cobran la indemnización y cuánto cada uno">
          {b.titulares > 0 && m.porBeneficiario !== null ? (
            <>
              <p>
                Con la familia que se cargó, el artículo llama a {b.titulares} {b.titulares === 1 ? "titular" : "titulares"}.
                La indemnización se reparte en partes iguales y cada uno cuenta como uno: no hay porcentajes por parentesco.
              </p>
              <div className="-mx-1 overflow-x-auto px-1">
                <table className="inf-tabla w-full min-w-[26rem] border-collapse text-sm print:min-w-0 print:text-[9.5pt]">
                  <tbody>
                    {b.detalle.map((d) => (
                      <tr key={d.concepto} className="border-b border-zinc-100">
                        <th scope="row" className="py-2 pr-3 text-left font-normal text-zinc-900">{d.concepto}</th>
                        <td className="py-2 pr-3 text-right tabular-nums text-zinc-600">
                          {d.cantidad} × {ars(m.porBeneficiario!)}
                        </td>
                        <td className="py-2 text-right font-medium tabular-nums text-zinc-900">{ars(d.cantidad * m.porBeneficiario!)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {b.desplazados.length > 0 ? (
                <p className="text-sm">
                  No entran en el reparto: {b.desplazados.map((d) => `${d.concepto} (${d.cantidad})`).join(", ")}. El
                  artículo los llama sólo ante la falta de los beneficiarios anteriores.
                </p>
              ) : null}
            </>
          ) : (
            <>
              <p>
                No se cargó quiénes quedaron, así que el informe no puede hacer el reparto. La indemnización se divide en
                partes iguales entre los titulares que llama el artículo, en este orden:
              </p>
              <ol className="space-y-1.5 text-sm">
                {BENEFICIARIOS_PRIMER_GRUPO.map((x) => (
                  <li key={x.inciso} className="flex gap-2.5">
                    <span className="font-semibold text-emerald-700">{x.inciso})</span>
                    <span>{x.texto}</span>
                  </li>
                ))}
              </ol>
              <p className="text-sm text-zinc-600">«{MUERTE_TEXTOS.art248Subsidiarios}»</p>
            </>
          )}
          <p className="rounded-lg bg-zinc-50 px-3.5 py-2.5 text-sm ring-1 ring-zinc-200">
            El artículo no pide sucesión para cobrar: fija su propia lista de beneficiarios. Si después aparece alguien con
            igual o mejor derecho, le reclama a quienes cobraron, no al empleador que pagó en plazo.
          </p>
        </Seccion>

        <Seccion n={sig()} titulo="Lo que ofrece el empleador y lo que surge de la ley">
          {comparacion ? (
            <>
              <div className="-mx-1 overflow-x-auto px-1">
                <table className="inf-tabla w-full min-w-[30rem] border-collapse text-sm print:min-w-0 print:text-[9.5pt]">
                  <thead>
                    <tr className="border-b border-zinc-300 text-left text-xs text-zinc-500">
                      <th scope="col" className="py-2 pr-3 font-medium">Rubro</th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">Según la ley</th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">Ofrece</th>
                      <th scope="col" className="py-2 text-right font-medium">Diferencia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparacion.porRubro ? (
                      comparacion.filas.map((f) => (
                        <tr key={f.clave} className="border-b border-zinc-100">
                          <th scope="row" className="py-2 pr-3 text-left font-normal text-zinc-900">{f.nombre}</th>
                          <td className="py-2 pr-3 text-right tabular-nums">{ars(f.ley)}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{f.ofrecido === null ? <span className="text-zinc-400">Sin dato</span> : ars(f.ofrecido)}</td>
                          <td className="py-2 text-right tabular-nums">{f.diferencia === null ? "—" : <Diferencia n={f.diferencia} />}</td>
                        </tr>
                      ))
                    ) : (
                      <tr className="border-b border-zinc-100">
                        <th scope="row" className="py-2 pr-3 text-left font-normal text-zinc-900">Total</th>
                        <td className="py-2 pr-3 text-right tabular-nums">{ars(comparacion.leyComparable)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{ars(comparacion.ofrecidoTotal)}</td>
                        <td className="py-2 text-right tabular-nums"><Diferencia n={comparacion.diferencia} /></td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <p className="text-sm">
                {comparacion.diferencia >= 1
                  ? "Una diferencia no prueba por sí sola que la oferta esté mal: puede haber un sueldo distinto, un tope de convenio o un concepto que se liquidó aparte. Sirve para preguntar, rubro por rubro, de dónde sale cada número."
                  : "La oferta cubre lo que surge de este cálculo en los rubros comparados. Igual conviene que cada rubro figure por separado en el recibo."}
              </p>
            </>
          ) : (
            <>
              <p>
                Si el empleador ya pasó un número, escribilo a mano en la columna del medio y comparalo rubro por rubro. Si
                sólo dio un total, comparalo con el total de la sección de rubros.
              </p>
              <div className="-mx-1 overflow-x-auto px-1">
                <table className="inf-tabla w-full min-w-[30rem] border-collapse text-sm print:min-w-0 print:text-[9.5pt]">
                  <thead>
                    <tr className="border-b border-zinc-300 text-left text-xs text-zinc-500">
                      <th scope="col" className="py-2 pr-3 font-medium">Rubro</th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">Según la ley</th>
                      <th scope="col" className="w-32 py-2 pr-3 text-right font-medium">Ofrece</th>
                      <th scope="col" className="w-28 py-2 text-right font-medium">Diferencia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {informe.rubros.map((f) => (
                      <tr key={f.clave} className="border-b border-zinc-200">
                        <th scope="row" className="py-2.5 pr-3 text-left font-normal text-zinc-900">{f.nombre}</th>
                        <td className="py-2.5 pr-3 text-right tabular-nums">{ars(f.monto)}</td>
                        <td className="py-2.5 pr-3"><span aria-hidden className="block border-b border-dotted border-zinc-400">&nbsp;</span></td>
                        <td className="py-2.5"><span aria-hidden className="block border-b border-dotted border-zinc-400">&nbsp;</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <p className="rounded-lg bg-zinc-50 px-3.5 py-2.5 text-sm ring-1 ring-zinc-200">
            Un pago menor a lo que corresponde se toma como entrega a cuenta del total, aunque se reciba sin reservas, y la
            diferencia se puede reclamar mientras no prescriba (art. 260 LCT).
          </p>
        </Seccion>

        <Seccion n={sig()} titulo="Lo que se cobra aparte">
          <p>
            Esta indemnización no reemplaza ni descuenta lo que paga la ART (si la muerte fue por un accidente de trabajo o
            una enfermedad profesional), el seguro de vida obligatorio, la pensión de ANSES ni los beneficios que fije el
            convenio colectivo. Son cosas distintas y se cobran todas. El artículo lo dice así:
          </p>
          <p className="border-l-2 border-emerald-600 pl-3.5 text-sm italic text-zinc-600">«{MUERTE_TEXTOS.art248Independencia}»</p>
        </Seccion>

        <Seccion n={sig()} titulo="Qué papeles juntar">
          <Lista
            items={[
              "El acta o certificado de defunción.",
              "Lo que prueba el vínculo de cada titular: acta de matrimonio o prueba de la convivencia, partidas de nacimiento de los hijos, el Certificado Único de Discapacidad si corresponde, y que los padres estaban a cargo si son ellos los que cobran.",
              "El DNI de cada titular.",
              "Los recibos de sueldo del último año: de ahí sale la mejor remuneración que es la base de todo.",
              "El convenio colectivo, si saben cuál es: ahí está el tope de la indemnización.",
              "El recibo de la liquidación final, con cada rubro discriminado.",
            ]}
          />
          <p className="text-sm">
            Conviene entregarle los papeles al empleador por escrito y quedarse con una copia firmada: el plazo de{" "}
            {DIAS_LIBERACION_EMPLEADOR} días se mira con la documentación que tenía o que le entregaron.
          </p>
        </Seccion>

        <Seccion n={sig()} titulo="Plazos que importan">
          <ol className="divide-y divide-zinc-100 border-y border-zinc-200">
            {informe.plazos.map((p) => (
              <li key={p.clave} className="inf-seccion grid gap-1 py-3 sm:grid-cols-[11rem_1fr] sm:gap-5">
                <div>
                  <p className="font-medium text-zinc-900">{p.titulo}</p>
                  {p.fecha ? <p className="text-sm tabular-nums text-emerald-800">hasta el {fechaLarga(p.fecha)}</p> : null}
                </div>
                <div>
                  <p className="text-sm">{p.detalle}</p>
                  <p className="mt-0.5 text-xs text-zinc-500">{p.norma}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="text-xs text-zinc-500">Días corridos, contados desde el día siguiente al fallecimiento.</p>
        </Seccion>

        <section className="inf-seccion rounded-xl border border-zinc-300 p-5 print:p-4">
          <h2 className={`${SERIF} text-lg font-medium text-zinc-900`}>Qué es y qué no es este informe</h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-700 print:text-[9.5pt]">
            Es una referencia de cálculo hecha con la ley vigente, para llegar a una conversación con el empleador o a un
            abogado con la cuenta hecha y explicada. No es asesoramiento legal ni una liquidación oficial: el resultado
            depende de datos que este informe no ve (lo que dicen los recibos, el convenio, los vínculos que hay que probar)
            y, si hay juicio, lo decide un juez. Ante cualquier duda, consulten con un abogado laboralista o con el sindicato.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-zinc-700 print:text-[9.5pt]">
            Supuestos del cálculo: contrato por tiempo indeterminado, período de prueba legal de {MESES_PERIODO_PRUEBA} meses,
            vacaciones según la escala de la ley y sueldo informado como bruto.
          </p>
          <h3 className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">Fuentes</h3>
          <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-zinc-600">
            {MUERTE_FUENTES.lista.map((f, i) => (
              <li key={f.nombre} className="flex gap-2">
                <span className="tabular-nums text-zinc-400">{i + 1}.</span>
                <span>
                  {f.nombre}. <span className="break-all text-zinc-500">{f.url}</span> · consultado el{" "}
                  {fechaLarga(MUERTE_FUENTES.consultadoEl)}.
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <p className="mt-8 border-t border-zinc-200 pt-3 text-[0.6875rem] leading-relaxed text-zinc-400 print:mt-6">
        CalculAR · calcular.ar{numero ? ` · Informe N.º ${numero}` : ""} · Elaborado con el texto vigente de la Ley de
        Contrato de Trabajo y normas oficiales.
      </p>
    </article>
  );
}

