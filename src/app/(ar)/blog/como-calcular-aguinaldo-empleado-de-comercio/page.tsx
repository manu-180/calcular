import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { FirmaAutor } from "@/components/FirmaAutor";
import { RespuestaPrimero } from "@/components/RespuestaPrimero";
import { PlanillaComercioCTA } from "@/components/PlanillaComercioCTA";
import { articleSchema, ORGANIZACION } from "@/lib/schema";
import {
  COMERCIO_APORTES_NO_REM,
  COMERCIO_APORTES_REMUNERATIVO,
  COMERCIO_FUENTES,
  respaldoComercioDe,
} from "@/data/convenios/comercio";
import { ejemploAguinaldoComercio } from "@/lib/ejemplo-comercio";
import { formatARS } from "@/lib/formato";

export function generateMetadata(): Metadata {
  const { anio } = ejemploAguinaldoComercio().mejor;
  return {
    title: `Aguinaldo de empleado de Comercio ${anio}: cómo calcularlo`,
    description:
      "El SAC de Comercio es el 50% del mejor sueldo del semestre e incluye los no remunerativos. Fórmula, ejemplo real y los 2 errores que te hacen cobrar menos.",
    alternates: { canonical: "/blog/como-calcular-aguinaldo-empleado-de-comercio" },
    openGraph: {
      type: "article",
      images: [
        {
          url: `/og?t=${encodeURIComponent(`Aguinaldo de Comercio ${anio}: cómo calcularlo`)}&s=${encodeURIComponent("50% del mejor sueldo, con lo no remunerativo incluido. Ejemplo real")}`,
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
  const { semestre, mejor, mejorTxt, r, sac, porCategoria } = ejemploAguinaldoComercio();
  const noRem = mejor.noRemunerativo;
  const mejorSueldo = sac.sacBruto * 2;
  // Lo que se pierde en mano si se descuenta el 17% también sobre la parte no remunerativa.
  const deMas = sac.sacNoRemunerativo * (COMERCIO_APORTES_REMUNERATIVO - COMERCIO_APORTES_NO_REM);
  const cuota = semestre.id === "primero" ? "junio" : "diciembre";

  const pasos = [
    {
      n: 1,
      titulo: "Tomá el mejor sueldo bruto del semestre",
      cuerpo:
        "El aguinaldo es el 50% del mejor sueldo mensual que cobraste en el semestre (Ley 23.041, art. 121 LCT). Para el de junio se mira de enero a junio; para el de diciembre, de julio a diciembre. Como la escala de Comercio sube con cada paritaria, el mejor sueldo casi siempre es el último. Tomá el bruto de ese mes: básico + sumas no remunerativas + antigüedad + presentismo.",
    },
    {
      n: 2,
      titulo: "Sumá lo no remunerativo (esto es clave en Comercio)",
      cuerpo: `El acuerdo paritario de Comercio dice expresamente que las sumas no remunerativas cuentan para el aguinaldo.${noRem > 0 ? ` En ${mejorTxt} son ${$(noRem)}: si las dejás afuera, son ${$(noRem / 2)} menos de aguinaldo bruto.` : ""} El bono por única vez es la excepción: ese no entra.`,
    },
    {
      n: 3,
      titulo: "Dividí ese sueldo por dos",
      cuerpo:
        "El aguinaldo bruto es justo la mitad de ese mejor sueldo. Si trabajaste el semestre completo, esa es tu cuota. Si entraste o te fuiste en el medio, es proporcional a los días trabajados (días que estuviste / días totales del semestre).",
    },
    {
      n: 4,
      titulo: "Restá los aportes para llegar al neto",
      cuerpo:
        "Acá va el segundo detalle: a la parte remunerativa del aguinaldo se le descuenta el 17% (11% jubilación + 3% PAMI + 3% obra social), pero a la parte que viene de las sumas no remunerativas solo el 3% de obra social. Si aplicás el 17% a todo el aguinaldo, descontás de más y te queda menos en mano.",
    },
  ];

  const errores = [
    {
      q: "Calcular el aguinaldo solo sobre el básico",
      a: `Es el error más común y el más caro. En Comercio, las sumas no remunerativas están en la base del aguinaldo.${noRem > 0 ? ` Si te olvidás de los ${$(noRem)} de ${mejorTxt}, perdés ${$(noRem / 2)} de aguinaldo bruto.` : ""}`,
    },
    {
      q: "Descontar el 17% sobre todo el aguinaldo",
      a: `La parte del aguinaldo que viene de las sumas no remunerativas solo paga el 3% de obra social, no el 17%. Si aplicás el 17% parejo, descontás de más${deMas > 0 ? `: en el ejemplo de un Vendedor B son unos ${$(deMas)} menos en mano` : ""}.`,
    },
    {
      q: "Promediar los sueldos del semestre en vez de tomar el mejor",
      a: "El aguinaldo NO es el promedio: es el 50% del mejor sueldo mensual del semestre. Como la escala de Comercio sube en cada paritaria, promediar (con sueldos viejos más bajos) siempre da menos de lo que corresponde.",
    },
    {
      q: "Olvidar la antigüedad y el presentismo",
      a: "El mejor sueldo del que sale el aguinaldo es el bruto completo: incluye la antigüedad (1% por año, sobre básico y no remunerativo) y el presentismo (8,33%) si los cobrás. Si tomás solo el básico de convenio, dejás plata afuera.",
    },
  ];

  const faqs = [
    {
      q: `¿Cuánto es el aguinaldo de un empleado de comercio en ${cuota} de ${mejor.anio}?`,
      a: `Para un Vendedor B (la categoría más común en locales), jornada completa, sin antigüedad y con presentismo: el mejor sueldo es el de ${mejorTxt}, ${$(mejorSueldo)} bruto. El aguinaldo bruto es la mitad, ${$(sac.sacBruto)}, y quedan unos ${$(sac.sacNeto)} en mano después de los aportes. Según la categoría, el aguinaldo bruto va de unos ${$(porCategoria[0].sac)} (Maestranza A) a ${$(porCategoria[2].sac)} (Vendedor D). Si tenés antigüedad, sumá un 1% por año al sueldo antes de dividirlo por dos.`,
    },
    {
      q: "¿Las sumas no remunerativas cuentan para el aguinaldo de comercio?",
      a: "Sí. El acuerdo paritario de Comercio dice expresamente que los montos no remunerativos cuentan para el aguinaldo (SAC), las vacaciones, la antigüedad, el presentismo, las horas extra y las indemnizaciones.",
    },
    {
      q: `¿Cuándo se cobra el aguinaldo ${mejor.anio}?`,
      a: "La primera cuota se paga hasta el 30 de junio y la segunda hasta el 18 de diciembre, con una tolerancia legal de cuatro días hábiles. Cada cuota es el 50% del mejor sueldo del semestre que corresponde (enero a junio para la primera, julio a diciembre para la segunda).",
    },
    {
      q: "¿El bono de $50.000 suma para el aguinaldo?",
      a: "No. Los bonos que dieron los acuerdos de julio y octubre de 2026 se pagan por única vez, en dos cuotas, y quedan afuera de la base del aguinaldo, de la antigüedad y del presentismo. La suma no remunerativa de todos los meses, en cambio, sí entra.",
    },
    {
      q: "¿Y si no trabajé todo el semestre?",
      a: "El aguinaldo es proporcional a los días trabajados: tomás el 50% del mejor sueldo y lo multiplicás por (días trabajados en el semestre ÷ días del semestre). Lo mismo si te despiden o renunciás en el medio: te corresponde el aguinaldo proporcional hasta el día que te vas.",
    },
    {
      q: "¿El aguinaldo paga Ganancias?",
      a: "Solo si tu sueldo es alto, y no se retiene todo junto: para Ganancias, el aguinaldo se reparte a lo largo del año. Lo explicamos en la guía «¿El aguinaldo paga Ganancias en 2026?».",
    },
  ];

  return { cuota, mejor, mejorTxt, mejorSueldo, noRem, deMas, r, sac, porCategoria, pasos, errores, faqs };
}

export default function Post() {
  const { cuota, mejor, mejorTxt, mejorSueldo, noRem, deMas, sac, porCategoria, pasos, errores, faqs } = contenido();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      ORGANIZACION,
      articleSchema({
        titulo: `Aguinaldo de empleado de Comercio ${mejor.anio}: cómo calcularlo`,
        descripcion:
          "Guía para calcular el aguinaldo (SAC) de un empleado de Comercio (CCT 130/75): el 50% del mejor sueldo del semestre con las sumas no remunerativas incluidas, el neto correcto con aportes 17%/3% y un ejemplo real.",
        url: "/blog/como-calcular-aguinaldo-empleado-de-comercio",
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
          Cómo calcular el aguinaldo de un empleado de comercio en {mejor.anio}, paso a paso
        </h1>
        <p className="text-zinc-600">
          El aguinaldo (SAC) es simple: la mitad del mejor sueldo del semestre. Pero en Comercio
          hay dos detalles que cambian el número: las sumas no remunerativas y cómo se descuentan
          los aportes. Acá tenés el método completo, con un ejemplo real del aguinaldo de {cuota} de{" "}
          {mejor.anio} y la fuente oficial.
        </p>
      </header>

      <RespuestaPrimero actualizado={COMERCIO_FUENTES.consultadoEl}>
        <p>
          El aguinaldo de un empleado de comercio es el <strong>50% de la mejor remuneración
          mensual del semestre</strong>. Ese sueldo{" "}
          <strong>incluye las sumas no remunerativas</strong> (así lo fija el acuerdo paritario).
          Ejemplo: un Vendedor B de jornada completa, sin antigüedad y con presentismo tiene en{" "}
          {mejorTxt} un sueldo de <strong>{$(mejorSueldo)}</strong>, por lo que su aguinaldo bruto de{" "}
          {cuota} es <strong>{$(sac.sacBruto)}</strong> y quedan{" "}
          <strong>unos {$(sac.sacNeto)} en mano</strong> (los aportes son 17% sobre la parte
          remunerativa y solo 3% sobre la no remunerativa). La primera cuota se paga hasta el{" "}
          <strong>30 de junio</strong> y la segunda, hasta el <strong>18 de diciembre</strong>.
        </p>
      </RespuestaPrimero>

      <p className="text-zinc-600">
        ¿Querés el número ya, sin hacer la cuenta? Poné el mejor sueldo en la{" "}
        <Link href="/aguinaldo" className="text-emerald-700 underline">
          calculadora de aguinaldo
        </Link>{" "}
        (gratis) y, si no sabés cuánto es el sueldo de la categoría, lo sacás de la{" "}
        <Link href="/convenios/comercio" className="text-emerald-700 underline">
          calculadora de sueldo de comercio
        </Link>
        . Abajo está el método para entender de dónde sale cada peso.
      </p>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-zinc-900">El método en 4 pasos</h2>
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
          La fórmula corta: <strong>Aguinaldo bruto = mejor sueldo del semestre ÷ 2</strong> (con
          lo no remunerativo incluido en ese sueldo), proporcional a los días trabajados si no estuviste
          el semestre completo.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          Ejemplo completo: Vendedor B, aguinaldo de {cuota} de {mejor.anio}
        </h2>
        <p className="text-zinc-600">
          Jornada completa, sin antigüedad, cobrando presentismo. El mejor sueldo del semestre es
          el de {mejorTxt}, con la escala firmada hasta hoy:
        </p>
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <table className="w-full min-w-[420px] text-sm">
            <tbody className="text-zinc-700">
              <tr className="border-b border-zinc-100">
                <td className="px-4 py-2.5">Mejor sueldo bruto del semestre ({mejorTxt})</td>
                <td className="px-4 py-2.5 text-right font-medium text-zinc-900">{$(mejorSueldo)}</td>
              </tr>
              <tr className="border-b border-zinc-100">
                <td className="px-4 py-2.5 font-semibold text-zinc-900">
                  = Aguinaldo bruto (÷ 2)
                </td>
                <td className="px-4 py-2.5 text-right font-semibold text-zinc-900">{$(sac.sacBruto)}</td>
              </tr>
              <tr className="border-b border-zinc-100">
                <td className="px-4 py-2.5">− Aportes 17% sobre la parte remunerativa</td>
                <td className="px-4 py-2.5 text-right font-medium text-zinc-900">
                  −{$(sac.sacRemunerativo * COMERCIO_APORTES_REMUNERATIVO)}
                </td>
              </tr>
              <tr className="border-b border-zinc-100">
                <td className="px-4 py-2.5">− Aportes 3% (OS) sobre la parte no remunerativa</td>
                <td className="px-4 py-2.5 text-right font-medium text-zinc-900">
                  −{$(sac.sacNoRemunerativo * COMERCIO_APORTES_NO_REM)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-zinc-900">≈ Aguinaldo en mano</td>
                <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                  ≈ {$(sac.sacNeto)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        {noRem > 0 ? (
          <p className="text-xs text-zinc-400">
            Del mejor sueldo de {$(mejorSueldo)}, son {$(sac.sacRemunerativo * 2)} remunerativos y{" "}
            {$(sac.sacNoRemunerativo * 2)} no remunerativos (los {$(noRem)} + su parte de presentismo).
            El aguinaldo mantiene esa proporción: por eso una parte paga 17% y la otra solo 3%. Si le
            aplicás un 17% parejo, te da unos {$(deMas)} menos de lo que corresponde.
          </p>
        ) : null}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          Aguinaldo bruto de {cuota} de {mejor.anio} por categoría
        </h2>
        <p className="text-zinc-600">
          Jornada completa, sin antigüedad, con presentismo. A cada uno le sumás un 1% por año de
          antigüedad antes de dividir por dos:
        </p>
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <table className="w-full min-w-[360px] text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-left text-zinc-500">
                <th className="px-4 py-2.5 font-medium">Categoría</th>
                <th className="px-4 py-2.5 text-right font-medium">Aguinaldo bruto</th>
              </tr>
            </thead>
            <tbody className="text-zinc-700">
              {porCategoria.map((c) => (
                <tr key={c.cat} className="border-b border-zinc-100 last:border-0">
                  <td className="px-4 py-2.5">{c.cat}</td>
                  <td className="px-4 py-2.5 text-right font-medium text-zinc-900">{$(c.sac)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-zinc-400">
          Para tu categoría, mes y antigüedad exactos, usá la{" "}
          <Link href="/aguinaldo" className="text-emerald-700 underline">
            calculadora de aguinaldo
          </Link>{" "}
          con el sueldo que te da la{" "}
          <Link href="/convenios/comercio" className="text-emerald-700 underline">
            calculadora de comercio
          </Link>
          .
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          Los errores que te hacen cobrar de menos
        </h2>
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
        <h2 className="text-xl font-bold text-zinc-900">Si liquidás sueldos de comercio</h2>
        <p className="text-zinc-600">
          Calcular un aguinaldo suelto es fácil. Lo que cansa, si liquidás a varias personas o todos
          los meses, es <strong>buscar la escala nueva en cada paritaria</strong> y rehacer las
          cuentas (sueldo, aguinaldo, vacaciones) sin equivocarte con lo no remunerativo ni con los
          aportes. Para eso armamos la planilla de Excel/Google Sheets con la escala oficial adentro
          y actualizada con cada acuerdo: ponés categoría, mes y jornada, y tenés el sueldo y el
          aguinaldo desglosados, con los mismos números que esta guía.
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
          {[...respaldoComercioDe(mejor.id).fuentes, COMERCIO_FUENTES.cct].map((f) => (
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
          <li>• Ley 23.041 y art. 121 LCT (Sueldo Anual Complementario), texto en Infoleg.</li>
        </ul>
        <p className="text-xs text-zinc-400">
          Última verificación: {COMERCIO_FUENTES.consultadoEl}. Calculá tu aguinaldo en la{" "}
          <Link href="/aguinaldo" className="text-emerald-700 underline">
            calculadora de aguinaldo
          </Link>
          , mirá{" "}
          <Link href="/aguinaldo/fechas" className="text-emerald-700 underline">
            cuándo se cobra en tu provincia
          </Link>
          , o aprendé a{" "}
          <Link
            href="/blog/como-liquidar-sueldo-empleado-de-comercio"
            className="text-emerald-700 underline"
          >
            liquidar el sueldo completo de comercio
          </Link>
          . ¿Liquidás todos los meses? Mirá la{" "}
          <Link href="/planillas" className="text-emerald-700 underline">
            planilla
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
