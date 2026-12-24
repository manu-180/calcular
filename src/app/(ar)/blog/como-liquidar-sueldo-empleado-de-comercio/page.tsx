import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { FirmaAutor } from "@/components/FirmaAutor";
import { RespuestaPrimero } from "@/components/RespuestaPrimero";
import { PlanillaComercioCTA } from "@/components/PlanillaComercioCTA";
import { articleSchema, ORGANIZACION } from "@/lib/schema";
import { COMERCIO_FUENTES, COMERCIO_PROXIMA_PARITARIA } from "@/data/convenios/comercio";
import { ejemploComercio } from "@/lib/ejemplo-comercio";
import { formatARS } from "@/lib/formato";
import { anioAR } from "@/lib/hoy";

export function generateMetadata(): Metadata {
  return {
    title: `Cómo liquidar un sueldo de Comercio ${anioAR()}, paso a paso`,
    description:
      "Básico por categoría, no remunerativos, antigüedad, presentismo, jornada parcial y descuentos del CCT 130/75, con un ejemplo real y la escala de FAECYS.",
    alternates: { canonical: "/blog/como-liquidar-sueldo-empleado-de-comercio" },
    openGraph: {
      type: "article",
      images: [
        {
          url: `/og?t=${encodeURIComponent(`Cómo liquidar un sueldo de Comercio ${anioAR()}`)}&s=${encodeURIComponent("Paso a paso, con ejemplo real y escala oficial CCT 130/75")}`,
          width: 1200,
          height: 630,
        },
      ],
    },
  };
}

const PUBLICADO = "15 de junio de 2026";

const $ = (n: number) => formatARS(n, 0);

function contenido() {
  const { mes, mesTxt, r, respaldo } = ejemploComercio();
  const noRem = mes.noRemunerativo;

  const pasos = [
    {
      n: 1,
      titulo: "Identificá la categoría y tomá el básico del mes",
      cuerpo:
        "El CCT 130/75 divide al personal en Maestranza, Administrativos (A a F), Cajeros (A a C), Auxiliares, Auxiliares especializados y Vendedores (A a D). La categoría figura en el recibo. Con la categoría y el mes, buscás el básico de convenio en la escala oficial de FAECYS. La más común en locales es Vendedor B.",
    },
    {
      n: 2,
      titulo: "Agregá las sumas no remunerativas del mes",
      cuerpo: `${
        noRem > 0
          ? `En ${mesTxt} son ${$(noRem)} para todas las categorías con jornada completa. No es un bono que se paga una vez: se cobra todos los meses. `
          : `En ${mesTxt} ya no hay: están todas dentro del básico. `
      }Hasta noviembre de 2026 fueron $120.000. Desde diciembre pasan $20.000 por mes al básico, hasta llegar a cero en mayo de 2027.${
        mes.asignacionExtraordinaria
          ? ` Este mes se suma aparte una cuota de ${$(mes.asignacionExtraordinaria)} del bono por única vez.`
          : ""
      }`,
    },
    {
      n: 3,
      titulo: "Calculá la antigüedad (1% por año)",
      cuerpo:
        "Es el 1% del sueldo por cada año cumplido en la empresa (art. 24 del CCT). Ojo, porque es lo que más se calcula mal: por instrucción expresa de FAECYS, la antigüedad va sobre el básico Y sobre las sumas no remunerativas. Con 10 años, sumás un 10% sobre el total de las dos.",
    },
    {
      n: 4,
      titulo: "Agregá el presentismo (8,33%) si corresponde",
      cuerpo:
        "Es el adicional por asistencia y puntualidad del art. 40: una doceava parte (8,33%) del sueldo del mes, con la antigüedad y las sumas no remunerativas incluidas. Se pierde con más de una falta injustificada en el mes; enfermedad, vacaciones y licencias legales no cuentan.",
    },
    {
      n: 5,
      titulo: "Ajustá por jornada si es a tiempo parcial",
      cuerpo:
        "La jornada completa del sector es de 8 horas. Con 6 horas se cobra el 75% (básico y no remunerativo en proporción), y con 4 horas, el 50%. La antigüedad y el presentismo se calculan sobre esos montos ya ajustados.",
    },
    {
      n: 6,
      titulo: "Restá los aportes para llegar al neto",
      cuerpo:
        "Al sueldo remunerativo se le descuenta el 17% de aportes de ley (11% jubilación + 3% PAMI + 3% obra social). Las sumas no remunerativas solo pagan el 3% de obra social (OSECAC), y por eso «rinden» más en mano. Aparte pueden ir la cuota sindical (2% si está afiliado) y, en sueldos altos, Ganancias.",
    },
  ];

  const errores = [
    {
      q: "Confundir el bono con la suma de todos los meses",
      a: `Son dos cosas distintas. La suma no remunerativa se cobra todos los meses${noRem > 0 ? ` (${$(noRem)} en ${mesTxt})` : ""} y entra en la antigüedad y el presentismo. El bono de $50.000 que trajo cada acuerdo se paga una sola vez, en dos cuotas, y no entra en ninguno de los dos.`,
    },
    {
      q: "Aplicar la antigüedad solo sobre el básico",
      a: "La circular de FAECYS es clara: la antigüedad se calcula sobre el básico más las sumas no remunerativas. Si la liquidás solo sobre el básico, pagás de menos.",
    },
    {
      q: "Descontar el 17% sobre todo el bruto",
      a: "Las sumas no remunerativas solo pagan el 3% de obra social, no el 17%. Si les aplicás el 17%, el neto te da mal (más bajo de lo que corresponde).",
    },
    {
      q: "Seguir con la escala del acuerdo anterior",
      a: "La circular de julio de 2026 traía una escala hasta mayo de 2027, pero el acuerdo del 27 de octubre la reemplazó por otra más alta desde ese mismo mes. Quien siguió con la tabla anterior pagó de menos. Antes de liquidar, fijate de qué acuerdo sale tu escala.",
    },
  ];

  const faqs = [
    {
      q: `¿Cuánto cobra un empleado de comercio en ${mesTxt}?`,
      a: `Un Vendedor B (la categoría más común en locales), con jornada completa y sin antigüedad, cobra ${$(r.basico)} de básico${noRem > 0 ? ` + ${$(noRem)} no remunerativos = ${$(r.basico + noRem)} brutos` : ""}. Con presentismo${r.asignacionExtraordinaria ? " y la cuota del bono" : ""} sube a ${$(r.bruto)}, y en mano le quedan cerca de ${$(r.neto)} antes de cuota sindical y Ganancias. Los básicos de las demás categorías van de ${$(mes.basicos["maestranza-a"])} (Maestranza A) a ${$(mes.basicos["vendedor-d"])} (Vendedor D / Administrativo F).`,
    },
    {
      q: "¿Qué necesito para liquidar un sueldo de comercio?",
      a: "La categoría del convenio, el mes que vas a liquidar, los años de antigüedad, la jornada y si cobra presentismo. Con eso y la escala oficial de FAECYS armás el bruto. Si le restás los aportes (17% sobre lo remunerativo y 3% sobre lo no remunerativo), llegás al neto.",
    },
    {
      q: "¿La planilla o calculadora reemplaza a un contador?",
      a: "No. Son herramientas para calcular y controlar. Para emitir los recibos oficiales de una empresa conviene un contador matriculado o un sistema de liquidación habilitado. Sirven para estimar, revisar que el recibo esté bien y liquidar más rápido cada mes.",
    },
    {
      q: "¿Cada cuánto cambia la escala de comercio?",
      a: `Suele cambiar cada 2 a 4 meses por las paritarias. En 2026 hubo tres acuerdos: marzo, julio y octubre. Las partes se vuelven a reunir en ${COMERCIO_PROXIMA_PARITARIA.cuando}. Por eso conviene usar siempre la escala del mes que estás liquidando, no una vieja.`,
    },
  ];

  return { mes, mesTxt, r, respaldo, noRem, pasos, errores, faqs };
}

export default function Post() {
  const { mesTxt, r, respaldo, noRem, pasos, errores, faqs } = contenido();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      ORGANIZACION,
      articleSchema({
        titulo: `Cómo liquidar un sueldo de Comercio ${anioAR()}, paso a paso`,
        descripcion:
          "Guía práctica para liquidar un sueldo del CCT 130/75 con la escala oficial de FAECYS: básico, sumas no remunerativas, antigüedad, presentismo, jornada parcial y descuentos, con un ejemplo real.",
        url: "/blog/como-liquidar-sueldo-empleado-de-comercio",
        modificado: "2026-12-23",
        publicado: "2026-06-15",
      }),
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
    <article className="space-y-8">
      <JsonLd data={jsonLd} />

      <header className="space-y-3">
        <p className="text-xs text-zinc-400">
          Guías · <FirmaAutor prefijo="por" /> · {PUBLICADO} · datos verificados al {COMERCIO_FUENTES.consultadoEl}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
          Cómo liquidar el sueldo de un empleado de comercio en {anioAR()}, paso a paso
        </h1>
        <p className="text-zinc-600">
          Liquidar un sueldo del CCT 130/75 (Empleados de Comercio) es sumar bien cinco cosas y
          restar los aportes. Acá tenés el método completo, con un ejemplo real de {mesTxt} y
          la escala oficial de FAECYS, sin depender de blogs desactualizados.
        </p>
      </header>

      <RespuestaPrimero actualizado={COMERCIO_FUENTES.consultadoEl}>
        <p>
          Para liquidar un sueldo de comercio: <strong>1)</strong> tomá el básico de la categoría
          según la escala oficial del mes; <strong>2)</strong> sumá lo no remunerativo
          {noRem > 0 ? <> (<strong>{$(noRem)}</strong> en {mesTxt})</> : null}; <strong>3)</strong> sumá la
          antigüedad (1% por año, sobre básico + no remunerativo); <strong>4)</strong> sumá el
          presentismo (8,33%) si corresponde; <strong>5)</strong> ajustá por jornada. Después restás
          los aportes: <strong>17% sobre lo remunerativo y solo 3% sobre lo no remunerativo</strong>.
          Ejemplo: un Vendedor B sin antigüedad y con presentismo cobra en {mesTxt}{" "}
          <strong>{$(r.bruto)} brutos</strong> y le quedan unos {$(r.neto)} en mano.
        </p>
      </RespuestaPrimero>

      <p className="text-zinc-600">
        ¿Querés el número ya, sin hacer la cuenta a mano? Poné la categoría y el mes en la{" "}
        <Link href="/convenios/comercio" className="text-emerald-700 underline">
          calculadora de sueldo de comercio
        </Link>{" "}
        (gratis). Para ver lo que queda en mano con tus datos, usá{" "}
        <Link href="/sueldo-neto/comercio" className="text-emerald-700 underline">
          sueldo neto de Comercio
        </Link>
        . Abajo está el método completo para entender de dónde sale cada peso.
      </p>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-zinc-900">El método en 6 pasos</h2>
        <ol className="space-y-4">
          {pasos.map((p) => (
            <li key={p.n} className="flex gap-4">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700">
                {p.n}
              </div>
              <div>
                <p className="font-semibold text-zinc-900">{p.titulo}</p>
                <p className="mt-0.5 text-sm text-zinc-600">{p.cuerpo}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="rounded-xl bg-white p-4 text-sm font-medium text-zinc-800 shadow-sm">
          La fórmula corta: <strong>Bruto = (básico + no remunerativo) × (1 + 1% × años de antigüedad) ×
          (1 + 8,33% si cobra presentismo)</strong>, proporcional a la jornada. El neto resta 17%
          sobre lo remunerativo y 3% sobre lo no remunerativo.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          Ejemplo completo: Vendedor B, {mesTxt}
        </h2>
        <p className="text-zinc-600">
          Jornada completa, sin antigüedad y con presentismo. El básico sale de la{" "}
          <a
            href={respaldo.fuentes[0].url}
            rel="nofollow noopener"
            target="_blank"
            className="text-emerald-700 underline"
          >
            circular oficial de FAECYS
          </a>
          :
        </p>
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <table className="w-full min-w-[420px] text-sm">
            <tbody className="text-zinc-700">
              <tr className="border-b border-zinc-100">
                <td className="px-4 py-2.5">Básico convencional (Vendedor B)</td>
                <td className="px-4 py-2.5 text-right font-medium text-zinc-900">{$(r.basico)}</td>
              </tr>
              {noRem > 0 ? (
                <>
                  <tr className="border-b border-zinc-100">
                    <td className="px-4 py-2.5">+ Sumas no remunerativas del mes</td>
                    <td className="px-4 py-2.5 text-right font-medium text-zinc-900">{$(noRem)}</td>
                  </tr>
                  <tr className="border-b border-zinc-100">
                    <td className="px-4 py-2.5">= Subtotal (sin presentismo)</td>
                    <td className="px-4 py-2.5 text-right font-medium text-zinc-900">{$(r.basico + noRem)}</td>
                  </tr>
                </>
              ) : null}
              <tr className="border-b border-zinc-100">
                <td className="px-4 py-2.5">+ Presentismo (8,33%)</td>
                <td className="px-4 py-2.5 text-right font-medium text-zinc-900">{$(r.presentismoTotal)}</td>
              </tr>
              {r.asignacionExtraordinaria ? (
                <tr className="border-b border-zinc-100">
                  <td className="px-4 py-2.5">+ Cuota del bono por única vez</td>
                  <td className="px-4 py-2.5 text-right font-medium text-zinc-900">
                    {$(r.asignacionExtraordinaria)}
                  </td>
                </tr>
              ) : null}
              <tr className="border-b border-zinc-100">
                <td className="px-4 py-2.5 font-semibold text-zinc-900">= Bruto</td>
                <td className="px-4 py-2.5 text-right font-semibold text-zinc-900">{$(r.bruto)}</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5">≈ En mano (tras aportes 17%/3%)</td>
                <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                  ≈ {$(r.neto)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-zinc-400">
          Si el empleado tuviera, por ejemplo, 10 años de antigüedad, se suma un 10% sobre (básico + no
          remunerativo) antes del presentismo. Para cualquier categoría, mes o antigüedad, el número
          exacto lo da la{" "}
          <Link href="/convenios/comercio" className="text-emerald-700 underline">
            calculadora
          </Link>
          .
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">Los 4 errores que más se cometen</h2>
        <div className="space-y-3">
          {errores.map((e) => (
            <div key={e.q} className="rounded-xl border border-zinc-200 bg-white p-4">
              <p className="font-semibold text-zinc-900">{e.q}</p>
              <p className="mt-1 text-sm text-zinc-600">{e.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">Si liquidás todos los meses</h2>
        <p className="text-zinc-600">
          La calculadora resuelve un sueldo suelto. Pero si liquidás a varias personas o todos los
          meses, lo que cansa es <strong>buscar la escala nueva en cada paritaria</strong> y rehacer
          la planilla. Para eso armamos la planilla de Excel/Google Sheets con la escala oficial
          adentro y actualizada con cada acuerdo: ponés categoría, mes y jornada, y tenés el bruto y
          el neto desglosados, con los mismos números que esta guía.
        </p>
      </section>

      {/* CTA al producto pago, enmarcado para quien liquida */}
      <PlanillaComercioCTA />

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
          {[...respaldo.fuentes, COMERCIO_FUENTES.cct].map((f) => (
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
          ))}
        </ul>
        <p className="text-xs text-zinc-400">
          Última verificación: {COMERCIO_FUENTES.consultadoEl}. Calculá un sueldo puntual en la{" "}
          <Link href="/convenios/comercio" className="text-emerald-700 underline">
            calculadora de comercio
          </Link>
          , o mirá la{" "}
          <Link href="/planillas" className="text-emerald-700 underline">
            planilla para liquidar todos los meses
          </Link>
          . ¿Tu paritaria le gana al IPC? Velo en la{" "}
          <Link href="/inflacion" className="text-emerald-700 underline">
            calculadora de inflación
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
