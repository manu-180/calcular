import type { Metadata } from "next";
import Link from "next/link";
import { CalculadoraComercio } from "@/components/CalculadoraComercio";
import { datosOferta } from "@/lib/oferta";
import { JsonLd } from "@/components/JsonLd";
import {
  CATEGORIAS_COMERCIO,
  COMERCIO_FUENTES,
  COMERCIO_HOMOLOGACIONES,
  COMERCIO_INCORPORACION,
  COMERCIO_PROXIMA_PARITARIA,
  MESES_COMERCIO,
  acuerdoComercioDe,
  respaldoComercioDe,
} from "@/data/convenios/comercio";
import { formatARS } from "@/lib/formato";
import { datasetSchema, ORGANIZACION } from "@/lib/schema";
import { RespuestaPrimero } from "@/components/RespuestaPrimero";
import { SelloVerificado } from "@/components/SelloVerificado";
import { calcularComercio, reunionDeComercio } from "@/lib/convenios";
import { anioAR, hoyAR, periodoDeMes, vigenteEn } from "@/lib/hoy";

// Title con la cifra de 8 horas del mes vigente: en Search Console la página sale para «cuánto
// cobra un empleado de comercio por 8 / 4 horas» y casi nadie la elegía (bitácora 2026-10-24).
export function generateMetadata(): Metadata {
  const { MES_TXT, VENDEDOR_B, $ } = datosDelMes();
  return {
    title: `Sueldo de Comercio ${MES_TXT}: ${$(VENDEDOR_B.bruto)} por 8 horas`,
    description: `Cuánto cobra un empleado de comercio por 8 horas en ${MES_TXT}: ${$(VENDEDOR_B.bruto)} brutos un Vendedor B con presentismo, unos ${$(VENDEDOR_B.neto)} en mano. Por 4 horas, la mitad. Calculá tu categoría con la escala de FAECYS.`,
    alternates: { canonical: "/convenios/comercio" },
    openGraph: {
      images: [
        {
          url: `/og?t=${encodeURIComponent(`Empleados de Comercio ${anioAR()}`)}&s=${encodeURIComponent("Calculadora y escala oficial CCT 130/75")}`,
          width: 1200,
          height: 630,
        },
      ],
    },
  };
}

// Ejemplo de referencia de las FAQ, computado desde la escala (regla 2-2: cero números a
// mano — al rotar la escala, las respuestas se actualizan solas). El mes es el que se liquida
// hoy (src/lib/hoy.ts), no uno fijo: la página no se queda anclada en un mes viejo.
function datosDelMes() {
  const MES = vigenteEn(MESES_COMERCIO, periodoDeMes);
  const MES_TXT = MES.etiqueta.toLowerCase();
  const VENDEDOR_B = calcularComercio({
    mesId: MES.id,
    categoriaId: "vendedor-b",
    aniosAntiguedad: 0,
    jornadaFactor: 1,
    conPresentismo: true,
  })!;
  const BASICO_MIN = Math.min(...Object.values(MES.basicos));
  const BASICO_MAX = Math.max(...Object.values(MES.basicos));
  const $ = (n: number) => formatARS(n, 0);
  return { MES, MES_TXT, VENDEDOR_B, BASICO_MIN, BASICO_MAX, $ };
}

type DatosDelMes = ReturnType<typeof datosDelMes>;

const crearFaqs = ({ MES, MES_TXT, VENDEDOR_B, BASICO_MIN, BASICO_MAX, $ }: DatosDelMes) => [
  {
    q: `¿Cuánto cobra un empleado de comercio en ${MES_TXT}?`,
    a: `Tomemos la categoría más común en locales (Vendedor B), con jornada completa y sin antigüedad: ${$(MES.basicos["vendedor-b"])} de básico${MES.noRemunerativo ? ` + ${$(MES.noRemunerativo)} no remunerativos` : ""}${MES.asignacionExtraordinaria ? ` + ${$(MES.asignacionExtraordinaria)} de asignación extraordinaria por única vez` : ""} = ${$(MES.basicos["vendedor-b"] + MES.noRemunerativo + (MES.asignacionExtraordinaria ?? 0))} brutos. Con presentismo sube a ${$(VENDEDOR_B.bruto)}. En mano quedan unos ${$(VENDEDOR_B.neto)} (antes de la cuota sindical y Ganancias). Las demás categorías van de ${$(BASICO_MIN)} (Maestranza A) a ${$(BASICO_MAX)} (Vendedor D y Administrativo F) de básico${MES.noRemunerativo ? `, siempre más los ${$(MES.noRemunerativo)}` : ""}.`,
  },
  {
    q: "¿El bono de comercio es de $20.000, de $50.000 o de $120.000?",
    a: "Las tres cifras existen, y por eso hay tanta confusión. Los $120.000 son la suma no remunerativa de todos los meses: $100.000 que vienen de los acuerdos de 2025 ($40.000 + $60.000) más los $20.000 del acuerdo del 26/3/2026. Desde diciembre bajan de a $20.000 por mes, porque pasan al básico. Los $50.000 son otra cosa: un bono por única vez, en dos cuotas de $25.000. Hubo dos: el del acuerdo de julio (se pagó en julio y agosto de 2026) y el del acuerdo del 27/10/2026 (octubre y noviembre). Ninguno suma antigüedad ni presentismo.",
  },
  {
    q: "¿Qué aumento tiene Comercio?",
    a: "El último acuerdo, del 27/10/2026, dio un 5,7% entre octubre y diciembre de 2026, sobre el total de septiembre (básico + $120.000): +1,9% en octubre, +3,8% en noviembre y +5,7% en diciembre. El anterior, del 22/7/2026, había dado otro 5,7% entre julio y septiembre, sobre el total de junio. Y el del 26/3/2026, un 5% entre abril y junio (+2%, +1,5% y +1,5%). En los tres, los tramos no se acumulan. Los dos últimos sumaron además un bono de $50.000 cada uno, en dos cuotas.",
  },
  {
    q: "¿Cómo se calcula la antigüedad en comercio?",
    a: "Es el 1% del sueldo por cada año que trabajaste en la empresa (art. 24 del CCT 130/75). La circular de FAECYS aclara que se aplica sobre el básico y también sobre las sumas no remunerativas. Con 10 años de antigüedad, por ejemplo, sumás un 10%.",
  },
  {
    q: "¿Qué es el presentismo y cuándo se pierde?",
    a: "Es la «asignación por asistencia y puntualidad» del art. 40 del CCT: una doceava parte (8,33%) de lo que cobrás en el mes, incluidas la antigüedad y las sumas no remunerativas. Lo perdés si faltás sin justificar más de una vez en el mes. Las faltas por enfermedad, accidente, vacaciones o licencias legales no cuentan.",
  },
  {
    q: "¿Cuánto cobro si trabajo 6 horas o media jornada?",
    a: `En proporción a tus horas. Con 6 horas cobrás el 75% del básico y de las sumas no remunerativas${MES.noRemunerativo ? ` (${$(MES.noRemunerativo * 0.75)} en vez de ${$(MES.noRemunerativo)})` : ""}. Con 4 horas, el 50%${MES.noRemunerativo ? ` (${$(MES.noRemunerativo * 0.5)})` : ""}. La jornada completa del sector es de 8 horas. La proporción sale de la LCT y de los acuerdos de 2026.`,
  },
  {
    q: "¿Cuándo se incorporan al básico los $120.000 no remunerativos?",
    a: "De a poco, entre diciembre de 2026 y mayo de 2027. El acuerdo de marzo pensaba pasarlos de golpe en julio, pero los de julio y octubre cambiaron el calendario. Hasta noviembre fueron $120.000 no remunerativos. Desde diciembre pasan al básico de a $20.000 por mes: quedan $100.000 en diciembre, $80.000 en enero, y así hasta $0 en mayo de 2027. Por ese pase el total que cobrás no cambia. Lo que cambia es cuánto de ese total es remunerativo: suben tus aportes, pero también tu jubilación, tu indemnización y tus vacaciones.",
  },
  {
    q: "¿Cuándo es la próxima paritaria de comercio?",
    a: `${hoyAR() <= COMERCIO_PROXIMA_PARITARIA.hastaISO ? `En ${COMERCIO_PROXIMA_PARITARIA.cuando}. El acuerdo del 27/10/2026 dice que ese mes las partes se reúnen a revisar las escalas.` : `${reunionDeComercio(hoyAR())}.`} Hoy la escala ya está fijada hasta mayo de 2027, con el mismo total de diciembre. Si firman un aumento, esos meses suben. Actualizamos esta página apenas FAECYS publique la circular oficial, nunca con versiones que circulan en los medios.`,
  },
  {
    q: "¿Me pueden pagar menos que la escala?",
    a: "No. La escala del convenio es un piso obligatorio para todos los empleadores de la actividad, estés afiliado al sindicato o no. Sí pueden pagarte más. Si te pagan menos, podés reclamar la diferencia. Tenés 2 años para hacerlo (art. 256 LCT).",
  },
  {
    q: "¿Cuánto queda en mano del sueldo de comercio?",
    a: "Del sueldo remunerativo se descuentan los aportes de ley: 11% de jubilación, 3% de PAMI y 3% de obra social. En total, 17%. Las sumas no remunerativas solo pagan el 3% de obra social (OSECAC), por eso «rinden» más en mano. Aparte te pueden descontar la cuota sindical (2% si estás afiliado) y, en sueldos altos, Ganancias.",
  },
  {
    q: "¿Las sumas no remunerativas cuentan para el aguinaldo?",
    a: "Sí. El acuerdo 2026 lo dice con todas las letras: los montos no remunerativos cuentan para el aguinaldo (SAC), las vacaciones, las horas extra, el presentismo, la antigüedad y la indemnización por despido. Para el aguinaldo, tu mejor sueldo del semestre incluye la suma no remunerativa de ese mes (el bono de $50.000 no).",
  },
  {
    q: "¿Qué categoría me corresponde?",
    a: "El CCT 130/75 agrupa al personal en Maestranza y servicios (limpieza, mantenimiento), Administrativos (A a F según la complejidad), Cajeros (A a C), Personal auxiliar (depósito, reparto), Auxiliares especializados y Vendedores (A a D). Tu categoría figura en el recibo de sueldo. Si hacés tareas de una categoría más alta, te tienen que pagar como tal.",
  },
];

export default function ComercioPage() {
  const datos = datosDelMes();
  const { MES, MES_TXT, VENDEDOR_B } = datos;
  const faqs = crearFaqs(datos);
  // Mes destacado = el que se liquida hoy.
  const destacado = MES;
  const vendedorB = VENDEDOR_B;
  const respaldo = respaldoComercioDe(MES.id);
  const acuerdo = acuerdoComercioDe(MES.id);
  const vendedorBSinPresentismo =
    destacado.basicos["vendedor-b"] +
    destacado.noRemunerativo +
    (destacado.asignacionExtraordinaria ?? 0);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      ORGANIZACION,
      datasetSchema({
        nombre: `Escala salarial Empleados de Comercio ${anioAR()} (CCT 130/75)`,
        descripcion:
          "Básicos por categoría del CCT 130/75 (FAECYS), de abril de 2026 a mayo de 2027, con las sumas no remunerativas, los bonos por única vez y los adicionales, verificados contra la circular oficial.",
        url: "/convenios/comercio",
        modificado: "2026-12-23",
      }),
      {
        "@type": "WebApplication",
        name: `Calculadora de sueldo de Empleados de Comercio ${anioAR()}`,
        url: "https://calcular.ar/convenios/comercio",
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web",
        image: "https://calcular.ar/og",
        offers: { "@type": "Offer", price: "0", priceCurrency: "ARS" },
        inLanguage: "es-AR",
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <article className="space-y-10">
      <JsonLd data={jsonLd} />

      <header className="space-y-3">
        <p className="text-sm font-medium text-emerald-700">
          <Link href="/convenios" className="hover:underline">
            Convenios
          </Link>{" "}
          · Empleados de Comercio
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
          Sueldo de Empleados de Comercio {anioAR()} (CCT 130/75)
        </h1>
        <p className="text-zinc-600">
          Elegí tu categoría y mirá <strong>tu sueldo de convenio</strong> con antigüedad,
          presentismo y jornada parcial, según la <strong>escala oficial de FAECYS</strong>.
          Incluye las sumas no remunerativas que tanto confunden. Lo chequeamos contra la
          circular, no contra blogs.
        </p>
      </header>

      <SelloVerificado
        verificadoEl={COMERCIO_FUENTES.consultadoEl}
        fuente={COMERCIO_FUENTES.escalas}
        norma={`CCT 130/75 · ${respaldo.homologacion}`}
      />

      <RespuestaPrimero actualizado={COMERCIO_FUENTES.consultadoEl}>
        <p>
          El sueldo de un Empleado de Comercio (CCT 130/75) se arma con el{" "}
          <strong>básico de la categoría</strong> +{" "}
          {destacado.noRemunerativo > 0 ? (
            <>
              los <strong>{formatARS(destacado.noRemunerativo, 0)} no remunerativos</strong> +{" "}
            </>
          ) : null}
          la{" "}
          <strong>antigüedad</strong> (1% por año) + el <strong>presentismo</strong> (8,33%)
          {destacado.asignacionExtraordinaria ? (
            <>
              , y este mes se suma una cuota de{" "}
              <strong>{formatARS(destacado.asignacionExtraordinaria, 0)}</strong> del bono por única
              vez
            </>
          ) : null}
          . Un Vendedor B (la categoría más común en locales) en {MES_TXT}, con jornada completa
          y sin antigüedad, cobra{" "}
          <strong>{formatARS(vendedorBSinPresentismo, 0)} brutos</strong> (
          {formatARS(vendedorB.bruto, 0)} con presentismo) y le quedan{" "}
          <strong>unos {formatARS(vendedorB.neto, 0)} en mano</strong>. La escala de FAECYS es un
          piso obligatorio para toda la actividad, estés afiliado al sindicato o no.
        </p>
        <p>
          ¿Trabajás media jornada? Mirá{" "}
          <Link href="/convenios/comercio/por-horas">
            cuánto cobra un empleado de comercio por 4, 6 y 8 horas
          </Link>
          , categoría por categoría.
        </p>
      </RespuestaPrimero>

      {/* La oferta de la planilla vive adentro de la calculadora, debajo del resultado: el
          momento de máxima intención es cuando la persona acaba de ver su número. */}
      <CalculadoraComercio oferta={datosOferta("planilla-comercio")} />

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          Escala salarial de {MES_TXT}, completa
        </h2>
        <div className="space-y-3 text-zinc-600">
          <p>
            Son los básicos de <strong>jornada completa</strong> que publicó FAECYS
            {acuerdo ? <> con el acuerdo del {acuerdo.firmado}</> : null}.
            {destacado.noRemunerativo > 0 ? (
              <>
                {" "}
                A todas las categorías se les suman los{" "}
                <strong>{formatARS(destacado.noRemunerativo, 0)} no remunerativos</strong> del mes
                {destacado.noRemunerativo < 120_000
                  ? " (eran $120.000 hasta noviembre: pasan al básico de a $20.000 por mes)"
                  : null}
                .
              </>
            ) : null}
            {destacado.asignacionExtraordinaria ? (
              <>
                {" "}
                Este mes se paga además una cuota de{" "}
                <strong>{formatARS(destacado.asignacionExtraordinaria, 0)}</strong> del bono por única
                vez. No está en la tabla porque no suma antigüedad ni presentismo.
              </>
            ) : null}
          </p>
        </div>
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-zinc-50 text-left text-zinc-700">
                  <th className="px-4 py-2.5 font-semibold">Categoría</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Básico {MES_TXT.split(" ")[0]}</th>
                  <th className="px-4 py-2.5 text-right font-semibold">+ No remunerativo</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {CATEGORIAS_COMERCIO.map((cat) => (
                  <tr key={cat.id} className="border-t border-zinc-100">
                    <td className="px-4 py-2.5 text-zinc-600">{cat.nombre}</td>
                    <td className="px-4 py-2.5 text-right text-zinc-600">
                      {formatARS(destacado.basicos[cat.id], 0)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-zinc-600">
                      {formatARS(destacado.noRemunerativo, 0)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-zinc-900">
                      {formatARS(destacado.basicos[cat.id] + destacado.noRemunerativo, 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="text-sm text-zinc-500">
          La escala de cada mes, con lo que cambió:{" "}
          {MESES_COMERCIO.map((m, i) => (
            <span key={m.id}>
              {i > 0 && " · "}
              <Link
                href={`/convenios/comercio/${m.id}`}
                className="font-medium text-emerald-700 hover:underline"
              >
                {m.etiqueta.toLowerCase()}
              </Link>
            </span>
          ))}
          .
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">Cómo se compone el sueldo</h2>
        <div className="space-y-3 text-zinc-600">
          <p>
            Tu sueldo de convenio se arma con el <strong>básico de tu categoría</strong> + las{" "}
            <strong>sumas no remunerativas</strong> del mes + la{" "}
            <strong>antigüedad</strong> (1% por año trabajado, sobre lo remunerativo y lo no
            remunerativo) + el <strong>presentismo</strong> (8,33% de lo que cobrás en el mes, si
            no faltaste sin justificar más de una vez).
          </p>
          <p className="rounded-xl bg-white p-4 font-medium text-zinc-800 shadow-sm">
            Sueldo bruto = (básico + no remunerativo) × (1 + 1% × años de antigüedad) × (1 + 8,33%
            si cobrás presentismo), en proporción a tu jornada. En julio, agosto, octubre y
            noviembre de 2026 se suma aparte una cuota de $25.000 del bono. Va sola: no la
            multiplican ni la antigüedad ni el presentismo.
          </p>
          <p>
            En 2026 hubo tres acuerdos entre FAECYS y las cámaras (CAC, CAME y UDECA). El del 26 de
            marzo ({COMERCIO_HOMOLOGACIONES.marzo}) dio un <strong>5% en tres tramos</strong> sobre
            los básicos de marzo. El del 22 de julio dio un <strong>5,7% en tres meses</strong> sobre
            el total de junio: lo explicamos en{" "}
            <Link href="/blog/aumento-comercio-agosto-2026" className="text-emerald-700 underline">
              la guía del aumento de agosto
            </Link>
            . El <strong>acuerdo del 27 de octubre de 2026</strong> dio otro{" "}
            <strong>5,7% en tres meses</strong> sobre el total de septiembre, en tramos que no se
            acumulan: +1,9% en octubre, +3,8% en noviembre y +5,7% en diciembre. También sumó un{" "}
            <strong>bono de $50.000</strong> en dos cuotas (octubre y noviembre) y mantuvo el
            calendario del pase al básico: $20.000 por mes entre diciembre de 2026 y mayo de 2027.
          </p>
          <p>
            <strong>{reunionDeComercio(hoyAR())}</strong>. Si firman un aumento, cambian las escalas de ese
            mes en adelante.
          </p>
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <caption className="border-b border-zinc-200 px-4 py-2.5 text-left text-xs font-semibold text-zinc-700">
                Cronograma de incorporación al básico (el total del mes no cambia)
              </caption>
              <tbody className="divide-y divide-zinc-100">
                {COMERCIO_INCORPORACION.map((tramo) => (
                  <tr key={tramo.etiqueta}>
                    <td className="px-4 py-2 text-zinc-700">{tramo.etiqueta}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-zinc-900">
                      {formatARS(tramo.noRemunerativo, 0)} no remunerativos
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-zinc-900">Preguntas frecuentes</h2>
        <div className="space-y-3">
          {faqs.map((f) => (
            <details
              key={f.q}
              className="ca-acordeon group rounded-xl border border-zinc-200 bg-white p-4 open:shadow-sm"
            >
              <summary className="cursor-pointer font-semibold text-zinc-800 group-open:text-emerald-700">
                {f.q}
              </summary>
              <p className="mt-2 text-sm text-zinc-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-xl bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-zinc-900">Fuentes oficiales</h2>
        <ul className="space-y-1.5 text-sm text-zinc-600">
          {[...respaldo.fuentes, COMERCIO_FUENTES.cct].map(
            (f) => (
              <li key={f.url}>
                •{" "}
                <a
                  href={f.url}
                  rel="nofollow noopener"
                  target="_blank"
                  className="text-emerald-700 underline"
                >
                  {f.nombre}
                </a>
              </li>
            )
          )}
        </ul>
        <p className="text-xs text-zinc-400">
          ¿Trabajaste un feriado?{" "}
          <Link href="/feriado-trabajado" className="text-emerald-700 underline">
            Se paga doble y acá sale la cuenta
          </Link>
          . El 26 de septiembre también cuenta:{" "}
          <Link href="/dia-del-empleado-de-comercio" className="text-emerald-700 underline">
            Día del Empleado de Comercio
          </Link>
          .
        </p>
        <p className="text-xs text-zinc-400">
          Última verificación: {COMERCIO_FUENTES.consultadoEl}. Para saber cuánto te queda en
          mano, mirá el{" "}
          <Link href="/sueldo-neto/comercio" className="text-emerald-700 underline">
            sueldo neto de Comercio
          </Link>
          . Si liquidás sueldos, seguí{" "}
          <Link
            href="/blog/como-liquidar-sueldo-empleado-de-comercio"
            className="text-emerald-700 underline"
          >
            cómo liquidar el sueldo de un empleado de comercio
          </Link>
          . Con tu sueldo de convenio, calculá tu{" "}
          <Link href="/aguinaldo" className="text-emerald-700 underline">
            aguinaldo
          </Link>{" "}
          (las sumas no remunerativas cuentan:{" "}
          <Link
            href="/blog/como-calcular-aguinaldo-empleado-de-comercio"
            className="text-emerald-700 underline"
          >
            mirá el paso a paso
          </Link>
          ), tus{" "}
          <Link href="/vacaciones" className="text-emerald-700 underline">
            vacaciones
          </Link>{" "}
          o tu{" "}
          <Link href="/indemnizacion" className="text-emerald-700 underline">
            indemnización por despido
          </Link>
          . ¿Tu paritaria le gana al IPC? Miralo en la{" "}
          <Link href="/inflacion" className="text-emerald-700 underline">
            calculadora de inflación
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
