import type { Metadata } from "next";
import Link from "next/link";
import { EmailCapture } from "@/components/EmailCapture";
import { JsonLd } from "@/components/JsonLd";
import { SelloVerificado } from "@/components/SelloVerificado";
import { ContraLosPrecios } from "@/components/paritarias/ContraLosPrecios";
import { TiraDeAumentos } from "@/components/paritarias/TiraDeAumentos";
import { COMERCIO_FUENTES } from "@/data/convenios/comercio";
import { UOCRA_PROXIMA_PARITARIA } from "@/data/convenios/uocra";
import { comprobadoEnFuente } from "@/lib/datos-vivos/comprobado";
import { formatARS } from "@/lib/formato";
import { anioAR, hoyAR } from "@/lib/hoy";
import { nombreMes, nombrePeriodo, sumarMeses, type Periodo } from "@/lib/inflacion";
import { productoPorSlug } from "@/lib/mp";
import { contraLosPrecios, mesesDeLaTira, paritarias, ultimoConAcuerdo, type Paritaria } from "@/lib/paritarias";
import { ORGANIZACION, datasetSchema } from "@/lib/schema";

export const revalidate = 86400;

const pct = (n: number) => `${n.toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;

export function generateMetadata(): Metadata {
  const mes = nombrePeriodo(hoyAR().slice(0, 7)).replace(" de ", " ");
  return {
    title: `Paritarias ${mes}: qué aumento tiene cada gremio`,
    description:
      "Comercio, UOCRA, Camioneros y casas particulares: el último acuerdo, cuánto sube el sueldo mes por mes y cuándo se vuelven a reunir. Leído del documento firmado.",
    alternates: { canonical: "/paritarias" },
    openGraph: {
      images: [
        {
          url: `/og?t=${encodeURIComponent(`Paritarias ${mes}`)}&s=${encodeURIComponent("Qué aumento tiene cada gremio, mes por mes")}`,
          width: 1200,
          height: 630,
        },
      ],
    },
  };
}

function resumenDelMes(filas: Paritaria[], p: Periodo): string {
  const suben = filas.filter((f) => f.aumentos.has(p)).map((f) => `${f.gremio} ${pct(f.aumentos.get(p)!)}`);
  const faltan = filas.filter((f) => !f.aumentos.has(p)).map((f) => f.gremio);
  const una = suben.length ? `${suben.join(", ")}.` : "Todavía no hay ningún aumento firmado para ese mes.";
  return suben.length && faltan.length ? `${una} Sin aumento firmado para ese mes: ${faltan.join(" y ")}.` : una;
}

function crearFaqs(filas: Paritaria[], hoy: Periodo) {
  const sigue = sumarMeses(hoy, 1);
  const de = (id: Paritaria["id"]) => filas.find((f) => f.id === id)!;
  return [
    { q: `¿Qué gremios tienen aumento en ${nombrePeriodo(hoy)}?`, a: resumenDelMes(filas, hoy) },
    { q: `¿Y en ${nombrePeriodo(sigue)}?`, a: resumenDelMes(filas, sigue) },
    { q: "¿Cuándo es la próxima paritaria de Comercio?", a: `${de("comercio").proxima} El último aumento firmado es el de ${nombrePeriodo(ultimoConAcuerdo(de("comercio")))}.` },
    { q: "¿Cuándo aumentan las empleadas domésticas?", a: `${de("casas").proxima} ${de("casas").sueldo}` },
    {
      q: "¿Qué se paga si el acuerdo se termina y no hay uno nuevo?",
      a: "La última escala firmada se sigue pagando hasta que haya otra. Cuando el acuerdo nuevo sale tarde y arranca en un mes que ya se pagó, el empleador liquida la diferencia aparte.",
    },
    {
      q: "¿El aumento es sobre el básico o sobre todo el sueldo?",
      a: "Sobre la escala del convenio. Al subir el básico sube también lo que se calcula con él: antigüedad, presentismo, horas extras y aguinaldo. En Comercio el porcentaje se cuenta sobre el básico más la suma no remunerativa del mes que fija el acuerdo. Si ya cobrás por encima de la escala, el acuerdo no obliga a subirte más allá del nuevo mínimo, salvo que lo diga.",
    },
  ];
}

export default async function ParitariasPage() {
  const hoyISO = hoyAR();
  const hoy = hoyISO.slice(0, 7);
  const filas = paritarias(hoyISO, await comprobadoEnFuente("convenio-uocra", UOCRA_PROXIMA_PARITARIA.comprobadoEl));
  const meses = mesesDeLaTira(hoyISO);
  const precios = contraLosPrecios();
  const faqs = crearFaqs(filas, hoy);

  return (
    <article className="space-y-12">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            ORGANIZACION,
            datasetSchema({
              nombre: `Aumentos de paritarias ${anioAR()} por gremio`,
              descripcion: "Aumento mensual acordado en Comercio, construcción, camioneros y casas particulares, con la fuente oficial de cada acuerdo.",
              url: "/paritarias",
              modificado: "2026-12-24",
              fuenteNombre: COMERCIO_FUENTES.escalas.nombre,
              fuenteUrl: COMERCIO_FUENTES.escalas.url,
            }),
            {
              "@type": "FAQPage",
              mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
            },
          ],
        }}
      />

      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 [text-wrap:balance]">
          Paritarias {anioAR()}: qué aumento tiene cada gremio y cuándo se vuelven a reunir
        </h1>
        <p className="max-w-prose text-zinc-600">
          Cada número sale del acuerdo firmado, no de una nota. Donde dice «a firmar», ese mes todavía no tiene aumento.
        </p>
      </header>

      <section aria-label="Aumentos por gremio">
        <ul className="divide-y divide-zinc-200 border-y border-zinc-200">
          {filas.map((f, i) => {
            const planilla = productoPorSlug(f.planilla);
            return (
              <li key={f.id} className="grid gap-x-8 gap-y-4 py-6 md:grid-cols-[14rem_1fr]">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-zinc-900">{f.gremio}</h2>
                  <p className="mt-0.5 text-sm text-zinc-600">{f.convenio}</p>
                  <a
                    href={f.fuente.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-sm text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
                  >
                    {f.acuerdo}
                  </a>
                </div>
                <div className="min-w-0 space-y-3">
                  <TiraDeAumentos meses={meses} aumentos={f.aumentos} hoy={hoy} gremio={f.gremio} fila={i} />
                  <p className="text-sm leading-relaxed text-zinc-700">
                    {f.sueldo} {f.proxima}
                  </p>
                  <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                    <Link href={f.calculadora} className="font-semibold text-emerald-700 underline-offset-2 hover:underline">
                      Calcular un sueldo
                    </Link>
                    {planilla ? (
                      <Link
                        href={planilla.rutaLanding}
                        className="text-zinc-600 underline-offset-2 hover:text-zinc-900 hover:underline"
                      >
                        ¿Los pagás vos? Planilla de Excel con esta escala, {formatARS(planilla.precio, 0)}
                      </Link>
                    ) : null}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-zinc-900">¿Quién le ganó a la inflación?</h2>
        <p className="max-w-prose text-zinc-600">
          De {nombreMes(precios.desde)} a {nombrePeriodo(precios.hasta)} los precios subieron {pct(precios.inflacion)}. Esto subió el bruto
          de cada gremio en los mismos meses, sin contar los bonos por única vez.
        </p>
        <ContraLosPrecios gremios={precios.gremios} inflacion={precios.inflacion} />
        <p className="text-sm text-zinc-600">
          Casas particulares no está porque su escala cargada arranca en agosto. Para comparar tu propio sueldo usá la{" "}
          <Link href="/inflacion" className="text-emerald-700 underline underline-offset-2">
            calculadora de sueldo contra inflación
          </Link>
          .
        </p>
      </section>

      <EmailCapture
        source="paritarias"
        headline="Avisame cuando se firme una paritaria"
        subtext="Los lunes te mandamos lo que cambió en la semana: escalas nuevas, inflación, monotributo. Si no cambió nada, no te escribimos."
      />

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-zinc-900">Preguntas frecuentes</h2>
        <div className="space-y-3">
          {faqs.map((f) => (
            <details key={f.q} className="ca-acordeon group rounded-xl border border-zinc-200 bg-white p-4 open:shadow-sm">
              <summary className="cursor-pointer font-semibold text-zinc-800 group-open:text-emerald-700">{f.q}</summary>
              <p className="mt-2 text-sm text-zinc-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <SelloVerificado
        verificadoEl={COMERCIO_FUENTES.consultadoEl}
        fuente={COMERCIO_FUENTES.escalas}
        norma="Comercio, UOCRA, Camioneros y casas particulares"
      />
    </article>
  );
}
