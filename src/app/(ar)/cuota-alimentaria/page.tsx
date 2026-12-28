import type { Metadata } from "next";
import { hreflangHeadAR } from "@/lib/hreflang-ar";
import Link from "next/link";
import { CalculadoraCuotaAlimentaria } from "@/components/CalculadoraCuotaAlimentaria";
import { EmailCapture } from "@/components/EmailCapture";
import { productoPorSlug } from "@/lib/mp";
import { JsonLd } from "@/components/JsonLd";
import { RespuestaPrimero } from "@/components/RespuestaPrimero";
import { articleSchema, ORGANIZACION } from "@/lib/schema";
import {
  CANASTA_CRIANZA,
  CANASTA_CRIANZA_FUENTE,
  CANASTA_CRIANZA_ULTIMO,
  TRAMOS_CRIANZA,
} from "@/data/canasta-crianza";
import { MESES_CUOTA, slugDeMes } from "@/lib/canasta-meses";
import { ArchivoMensualLinks } from "@/components/ArchivoMensualLinks";
import { formatARS } from "@/lib/formato";
import { OtrosPaises } from "@/components/OtrosPaises";
import { anioAR } from "@/lib/hoy";

// Función y no constante: el clúster hreflang se evalúa con la fecha del día (check_mes_en_render).
export function generateMetadata(): Metadata {
  return {
    // El título con el rango de montos (16/10) seguía en 1,1% de CTR en posición 6 (3567 impresiones,
    // 9/11-23/11). La gente pregunta «cuánto corresponde» y «qué porcentaje»: el título responde a esa
    // pregunta y la description lleva los montos y que no hay porcentaje fijo (mejora continua, 24/11).
    title: `¿Cuánto corresponde de cuota alimentaria por hijo en ${anioAR()}?`,
    description: `Criar a un hijo cuesta de ${formatARS(CANASTA_CRIANZA_ULTIMO.valores["menor-1"].total, 0)} a ${formatARS(CANASTA_CRIANZA_ULTIMO.valores["6-a-12"].total, 0)} por mes (INDEC, ${CANASTA_CRIANZA_ULTIMO.etiqueta}). No hay porcentaje fijo: calculá cuánto le toca a cada progenitor, con 1, 2 o más hijos.`,
    alternates: { canonical: "/cuota-alimentaria", languages: hreflangHeadAR("/cuota-alimentaria") },
  };
}

const U = CANASTA_CRIANZA_ULTIMO;
const menor = U.valores["menor-1"].total;
const mayor = U.valores["6-a-12"].total;

// Variación año contra año del tramo más consultado (6 a 12), computada — nunca a mano.
const hace12 = CANASTA_CRIANZA[CANASTA_CRIANZA.length - 13];
const varAnual = Math.round((U.valores["6-a-12"].total / hace12.valores["6-a-12"].total - 1) * 1000) / 10;

const armarFaqs = () => [
  {
    q: `¿Cuánto es la cuota alimentaria en ${anioAR()}?`,
    a: `No hay un monto único: la ley no fija una suma ni un porcentaje del sueldo. Lo que sí hay es un dato oficial de referencia, la canasta de crianza del INDEC, que mide cuánto cuesta por mes mantener y cuidar a un hijo. En ${U.etiqueta} va de ${formatARS(menor, 0)} para un bebé menor de 1 año a ${formatARS(mayor, 0)} para un chico de 6 a 12 años. Ese costo lo cubren los dos progenitores, cada uno según lo que gana. Así que la cuota de uno es una parte de ese total, no el total.`,
  },
  {
    q: "¿Qué es la canasta de crianza del INDEC?",
    a: "Es lo que cuesta por mes criar a un chico, medido en pesos. El INDEC la publica desde 2020. Tiene dos partes: los bienes y servicios (comida, ropa, salud, educación, transporte, vivienda) y el cuidado, que es el tiempo de crianza pasado a plata. Se calcula para cuatro tramos de edad, hasta los 12 años inclusive. No es una cuota alimentaria ni un mínimo legal. Es una medición que jueces y abogados usan como referencia del costo real.",
  },
  {
    q: "¿Quién fija el monto de la cuota alimentaria?",
    a: "Lo acuerdan los progenitores. Si no se ponen de acuerdo, lo fija un juez. La ley dice que los alimentos dependen de lo que necesita el hijo y de lo que puede pagar cada progenitor (art. 659 del Código Civil y Comercial). Ninguna calculadora reemplaza esa decisión. Sirve para llegar a la charla con un número basado en datos oficiales.",
  },
  {
    q: "¿Por qué el cuidado cuenta como aporte y no solo la plata?",
    a: "Porque lo dice la ley. El art. 660 del Código Civil y Comercial dice que las tareas de todos los días del progenitor que cuida al hijo valen plata y cuentan como aporte. Por eso la canasta separa el cuidado: quien lleva el día a día ya pone esa parte con su tiempo. Eso se tiene en cuenta al fijar cuánto pone el otro en dinero.",
  },
  {
    q: "¿Se reparte mitad y mitad entre los dos progenitores?",
    a: "No siempre. Los dos deben la manutención (art. 658), pero cada uno según lo que puede (art. 659): si uno tiene más plata, aporta más. Con cuidado compartido, el art. 666 agrega que quien gana más pase una cuota para que el hijo viva igual en las dos casas. Por eso la calculadora reparte el costo según los ingresos de cada uno, en vez de dividirlo por dos.",
  },
  {
    q: "¿Hasta qué edad se paga la cuota alimentaria?",
    a: "Hasta los 21 años. Se extiende hasta los 25 si el hijo estudia o se capacita en un arte u oficio y eso le impide mantenerse por sus propios medios (art. 663 del Código Civil y Comercial).",
  },
  {
    q: "Mi hijo tiene más de 12 años, ¿cuánto cuesta criarlo?",
    a: "El INDEC no publica ese tramo: la canasta de crianza llega hasta los 12 años inclusive. Preferimos decirlo antes que inventar un número que nadie midió. Como referencia, el tramo de 6 a 12 años es el más caro de los cuatro. En la adolescencia los gastos de educación, transporte y ropa siguen subiendo, así que tomá ese valor como piso, no como techo.",
  },
  {
    q: "¿La cuota alimentaria se actualiza?",
    a: "Sí, y conviene que el acuerdo o la sentencia diga cómo. Lo común es atarla a un índice (el IPC del INDEC o la misma canasta de crianza) o a un porcentaje del ingreso de quien paga. Así no hay que volver a juicio cada vez que suben los precios. Esta página usa siempre el último mes que publicó el INDEC, así que el número de referencia se actualiza solo.",
  },
  {
    q: "¿Qué pasa si no se paga la cuota?",
    a: "Se reclama ante la Justicia. Puede terminar en embargo del sueldo, intereses sobre la deuda y la inscripción en el Registro de Deudores Alimentarios Morosos de cada jurisdicción (que traba trámites como renovar el registro de conducir o pedir un crédito). Conviene verlo con un abogado, porque el trámite y los registros cambian según la provincia.",
  },
];

export default function CuotaAlimentariaPage() {
  const faqs = armarFaqs();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      ORGANIZACION,
      {
        "@type": "WebApplication",
        name: `Calculadora de cuota alimentaria ${anioAR()}`,
        url: "https://calcular.ar/cuota-alimentaria",
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web",
        image: "https://calcular.ar/og",
        offers: { "@type": "Offer", price: "0", priceCurrency: "ARS" },
        inLanguage: "es-AR",
      },
      articleSchema({
        titulo:
          `Cuota alimentaria ${anioAR()}: cuánto es por hijo según la canasta de crianza del INDEC`,
        descripcion:
          "Monto de referencia de la cuota alimentaria a partir del costo oficial de crianza del INDEC y del reparto por capacidad económica entre progenitores (arts. 658, 659 y 660 CCyC).",
        url: "/cuota-alimentaria",
        modificado: "2026-10-06",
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
    <article className="space-y-10">
      <JsonLd data={jsonLd} />

      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
          Cuota alimentaria {anioAR()}: el monto de referencia, con el dato del INDEC
        </h1>
        <p className="text-zinc-600">
          La ley no fija un monto ni un porcentaje: fija un <strong>criterio</strong>. Acá lo
          aplicamos con números oficiales: cuánto cuesta criar a tus hijos según la{" "}
          <strong>canasta de crianza del INDEC</strong>, y cómo se reparte ese costo entre los dos
          progenitores según lo que gana cada uno.
        </p>
      </header>

      <RespuestaPrimero actualizado={CANASTA_CRIANZA_FUENTE.consultadoEl}>
        <p>
          No hay un monto legal de cuota alimentaria. Lo acuerdan los progenitores o lo fija un
          juez, mirando lo que necesita el hijo y lo que puede pagar cada uno. El dato oficial de
          referencia es la <strong>canasta de crianza del INDEC</strong>: en {U.etiqueta}, criar a
          un chico cuesta entre <strong>{formatARS(menor, 0)}</strong> (menor de 1 año) y{" "}
          <strong>{formatARS(mayor, 0)}</strong> (6 a 12 años) por mes, con bienes, servicios y el
          valor del cuidado. Ese costo lo deben <strong>los dos</strong> progenitores, cada uno
          según lo que puede (art. 659). Y el cuidado de quien vive con el hijo cuenta como aporte
          (art. 660).
        </p>
      </RespuestaPrimero>

      <div>
        <CalculadoraCuotaAlimentaria precioInforme={productoPorSlug("informe-cuota-alimentaria")?.precio} />
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          Cuánto cuesta criar un hijo por mes en {U.etiqueta}
        </h2>
        <div className="space-y-3 text-zinc-600">
          <p>
            Son los valores oficiales del INDEC del último mes publicado, separados en sus dos
            partes: los <strong>bienes y servicios</strong> que consume el chico y el{" "}
            <strong>costo del cuidado</strong> (las horas de crianza, pasadas a plata). Si querés
            entender de dónde sale cada número, mirá{" "}
            <Link href="/blog/cuanto-cuesta-criar-un-hijo-argentina" className="text-emerald-700 underline">
              cuánto cuesta criar un hijo en la Argentina
            </Link>
            .
          </p>
        </div>
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-zinc-50 text-left text-zinc-700">
                  <th className="px-4 py-2.5 font-semibold">Tramo de edad</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Bienes y servicios</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Cuidado</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {TRAMOS_CRIANZA.map((t) => (
                  <tr key={t.id} className="border-t border-zinc-100">
                    <td className="px-4 py-2.5 text-zinc-600">
                      {t.nombre}
                      <span className="block text-xs text-zinc-400">{t.escolaridad}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right text-zinc-900">
                      {formatARS(U.valores[t.id].bienes, 0)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-zinc-900">
                      {formatARS(U.valores[t.id].cuidado, 0)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-zinc-900">
                      {formatARS(U.valores[t.id].total, 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="text-sm text-zinc-500">
          Fuente: INDEC, canasta de crianza de {U.etiqueta}. En doce meses, el tramo de 6 a 12 años
          pasó de {formatARS(hace12.valores["6-a-12"].total, 0)} ({hace12.etiqueta}) a{" "}
          {formatARS(U.valores["6-a-12"].total, 0)}: un <strong>{varAnual.toFixed(1)}%</strong> más.
          Por eso conviene que el acuerdo o la sentencia diga cómo se actualiza la cuota.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">La canasta de crianza, mes por mes</h2>
        <p className="text-zinc-600">
          Cada mes tiene su página con los valores de los cuatro tramos, cuánto se movió contra la
          inflación de ese mes y cuánto habría que actualizar un monto fijado en ese momento. Sirve
          para revisar una cuota vieja con el dato del mes en que se acordó.
        </p>
        <ArchivoMensualLinks
          items={[...MESES_CUOTA].reverse().map((m) => ({
            periodo: m.periodo,
            href: `/cuota-alimentaria/${slugDeMes(m)}`,
            etiqueta: m.etiqueta,
          }))}
        />
      </section>

      {/* El newsletter semanal trae el IPC del INDEC: es la promesa que se puede cumplir hoy. No
          prometer un aviso de la canasta de crianza mientras el newsletter no la incluya. */}
      <EmailCapture
        source="cuota-alimentaria"
        headline="Sabé cuándo conviene actualizar la cuota"
        subtext="Una vez por semana te mandamos los números oficiales que cambiaron. Arrancamos por la inflación del INDEC, que es con lo que se actualizan muchas cuotas. Sin spam: te das de baja con un clic."
      />

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          Cómo se pasa del costo de crianza a la cuota
        </h2>
        <div className="space-y-3 text-zinc-600">
          <p>
            El costo de criar al hijo no es la cuota: es el <strong>total a cubrir</strong>. La
            cuota es la parte que le toca al progenitor que no vive con el chico. La ley da tres
            reglas para repartir:
          </p>
          <ol className="ml-5 list-decimal space-y-2">
            <li>
              <strong>Los dos deben la manutención</strong> (arts. 658 y 659): comida, vivienda,
              salud, educación, esparcimiento, vestimenta y lo necesario para aprender un oficio o
              profesión.
            </li>
            <li>
              <strong>El cuidado también es un aporte</strong> (art. 660): las tareas de todos los
              días de quien vive con el hijo valen plata y cuentan. Por eso separamos el cuidado en
              la tabla: quien lleva el día a día ya está poniendo esa parte.
            </li>
            <li>
              <strong>Se reparte según lo que puede cada uno</strong> (art. 659): quien tiene más
              plata aporta más. No es mitad y mitad de entrada.
            </li>
          </ol>
          <p>
            La calculadora hace exactamente eso: suma el costo de crianza de los hijos y lo reparte
            según los ingresos que cargues. Es un punto de partida con base, no una sentencia. Si
            necesitás el cálculo explicado por escrito para llevar a una mediación, está el{" "}
            <Link href="/informes/cuota-alimentaria" className="text-emerald-700 underline">
              informe de cuota alimentaria
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">Lo que esta calculadora no puede saber</h2>
        <div className="space-y-3 text-zinc-600">
          <p>
            Te lo decimos de entrada: la canasta del INDEC es un promedio del Gran Buenos Aires, y
            cada familia tiene cosas que ninguna tabla mide. Un juez sí las mira:
          </p>
          <ul className="ml-5 list-disc space-y-1.5">
            <li>Colegio privado, obra social o prepaga, y tratamientos de salud específicos.</li>
            <li>Gastos extraordinarios (una cirugía, un viaje de egresados, útiles de inicio de clases).</li>
            <li>Vivienda: quién paga el alquiler o la hipoteca donde vive el chico.</li>
            <li>
              Ingresos no declarados, trabajo informal, o capacidad económica que no coincide con el
              recibo de sueldo.
            </li>
            <li>Deudas, otras obligaciones alimentarias e hijos de otras uniones.</li>
            <li>Hijos de 13 años o más, para los que el INDEC no publica un tramo.</li>
          </ul>
          <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
            <strong>Esto no es asesoramiento legal.</strong> Es una estimación con datos oficiales
            para que llegues informado a la negociación o a la consulta. Antes de firmar un acuerdo o
            presentar un reclamo, hablá con un abogado de familia. En muchas provincias hay defensorías
            y patrocinio jurídico gratuito para temas de alimentos.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-zinc-900">Preguntas frecuentes</h2>
        <div className="space-y-3">
          {faqs.map((f) => (
            <details
              key={f.q}
              className="ca-acordeon group rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
            >
              <summary className="cursor-pointer font-semibold text-zinc-900 marker:content-none">
                {f.q}
              </summary>
              <p className="mt-2 text-zinc-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="space-y-2 border-t border-zinc-100 pt-6">
        <h2 className="text-sm font-semibold text-zinc-700">Fuentes oficiales</h2>
        <ul className="space-y-1 text-sm">
          <li>
            •{" "}
            <a
              href={CANASTA_CRIANZA_FUENTE.informe}
              rel="nofollow noopener"
              target="_blank"
              className="text-emerald-700 underline"
            >
              INDEC: valorización mensual de la canasta de crianza (informes técnicos)
            </a>
          </li>
          <li>
            •{" "}
            <a
              href={CANASTA_CRIANZA_FUENTE.url}
              rel="nofollow noopener"
              target="_blank"
              className="text-emerald-700 underline"
            >
              INDEC: serie mensual por tramo de edad (planilla oficial, de enero 2020 en adelante)
            </a>
          </li>
          <li>
            •{" "}
            <a
              href="https://www.argentina.gob.ar/justicia/derechofacil/aplicalaley/los-alimentos-de-los-hijos"
              rel="nofollow noopener"
              target="_blank"
              className="text-emerald-700 underline"
            >
              Ministerio de Justicia: los alimentos de los hijos (arts. 658 a 663 del Código Civil y
              Comercial)
            </a>
          </li>
          <li>
            •{" "}
            <a
              href="https://servicios.infoleg.gob.ar/infolegInternet/anexos/235000-239999/235975/norma.htm"
              rel="nofollow noopener"
              target="_blank"
              className="text-emerald-700 underline"
            >
              InfoLEG: Código Civil y Comercial de la Nación, texto oficial (arts. 658 a 670)
            </a>
          </li>
        </ul>
        <p className="text-xs text-zinc-400">
          Última verificación: {CANASTA_CRIANZA_FUENTE.consultadoEl} · canasta de {U.etiqueta}. Mirá
          también la{" "}
          <Link href="/sueldo-neto" className="text-emerald-700 underline">
            calculadora de sueldo neto
          </Link>{" "}
          para estimar el ingreso de bolsillo que entra en esta cuenta, la{" "}
          <Link href="/inflacion" className="text-emerald-700 underline">
            calculadora de inflación
          </Link>{" "}
          para actualizar una cuota vieja, la{" "}
          <Link href="/aguinaldo" className="text-emerald-700 underline">
            calculadora de aguinaldo
          </Link>{" "}
          y la{" "}
          <Link href="/canasta-basica" className="text-emerald-700 underline">
            canasta básica de tu hogar
          </Link>
          .
        </p>
      </section>
      <OtrosPaises concepto="pension-alimentos" />
    </article>
  );
}
