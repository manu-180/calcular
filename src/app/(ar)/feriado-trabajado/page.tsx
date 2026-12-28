import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { CalculadoraFeriadoTrabajado } from "@/components/CalculadoraFeriadoTrabajado";
import { JsonLd } from "@/components/JsonLd";
import { PlanillaComercioCTA } from "@/components/PlanillaComercioCTA";
import { RespuestaPrimero } from "@/components/RespuestaPrimero";
import { FuentesOficiales } from "@/components/SelloVerificado";
import { CATEGORIAS_COMERCIO, MESES_COMERCIO, type CategoriaComercioId } from "@/data/convenios/comercio";
import { LCT_FERIADOS } from "@/data/dia-empleado-comercio";
import { FERIADOS_FUENTES } from "@/data/feriados";
import { calcularComercio } from "@/lib/convenios";
import { calcularFeriado } from "@/lib/feriado-trabajado";
import { calendarioDe, proximosFeriados, sePagaDoble } from "@/lib/feriados";
import { formatARS } from "@/lib/formato";
import { anioAR, fechaLarga, hoyAR, periodoDeMes, vigenteEn } from "@/lib/hoy";
import { articleSchema, ORGANIZACION } from "@/lib/schema";
import { openGraphDe } from "@/lib/seo";

const RUTA = "/feriado-trabajado";
const SUELDO_EJEMPLO = 1_200_000;
const A_LA_VISTA = 5;

export function generateMetadata(): Metadata {
  return {
    title: `Feriado trabajado ${anioAR()}: cuánto se paga y cómo se calcula`,
    description:
      "Si trabajás un feriado cobrás el día y otro igual. Calculá cuánto te suman por mes, por día o por hora, y mirá qué días se pagan doble.",
    alternates: { canonical: RUTA },
    openGraph: openGraphDe({
      ruta: RUTA,
      titulo: "¿Cuánto se paga un feriado trabajado?",
      bajada: "La cuenta de la ley, por mes, por día o por hora",
    }),
  };
}

const faqs = [
  {
    q: "¿Trabajar el 24 o el 31 de diciembre se paga doble?",
    a: "No. Para la ley son días comunes y se cobran como cualquier otro. Los feriados son el 25 de diciembre y el 1 de enero. Cuando hay asueto, alcanza a la administración pública.",
  },
  {
    q: "¿El sueldo se divide por 25 o por 30?",
    a: "Por 25. El artículo 169 de la Ley de Contrato de Trabajo manda usar la misma cuenta que para las vacaciones (artículo 155), que divide el sueldo del mes por 25. Dividiendo por 30 te pagan de menos.",
  },
  {
    q: "¿Me pueden dar un franco en vez de pagarme el doble?",
    a: "La ley habla de plata: si trabajaste el feriado, cobrás el día «más una cantidad igual» (artículo 166). Un franco no reemplaza ese pago. Tu convenio puede darte algo más, nunca menos.",
  },
  {
    q: "¿Qué pasa si el feriado cae domingo o en mi día de franco?",
    a: "Si no trabajás y cobrás por mes, tu sueldo no cambia. Si cobrás por día o por hora, te lo pagan igual, aunque caiga domingo. Y si lo trabajás, va doble.",
  },
  {
    q: "¿El feriado trabajado cuenta para el aguinaldo?",
    a: "Sí. Es parte del sueldo de ese mes: lleva los mismos aportes y suma para el mejor mes del semestre, que es con el que se calcula el aguinaldo.",
  },
  {
    q: "¿Y las empleadas de casas particulares?",
    a: "Tienen su propia ley, la 26.844. Las horas extras en feriados, domingos y sábados después de las 13 llevan un recargo del 100 % (artículo 25), o sea que se pagan dobles. El valor de la hora de cada categoría está en la calculadora de empleada doméstica.",
  },
];

function fechaConDia(iso: string): string {
  return new Date(`${iso}T12:00:00Z`)
    .toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .replace(",", "");
}

export default function Page() {
  const hoy = hoyAR();
  const anio = anioAR();
  const proximos = proximosFeriados(hoy, 14);
  const siguiente = proximos.find((f) => sePagaDoble(f.tipo))!;
  const incompletos = [anio, anio + 1].map(calendarioDe).filter((c) => !c.completo && proximos.some((f) => f.fecha.startsWith(`${c.anio}`)));

  const filas = proximos.map((f, i) => {
    const suAnio = f.fecha.slice(0, 4);
    const elDeAntes = i === 0 ? String(anio) : proximos[i - 1].fecha.slice(0, 4);
    return (
      <Fragment key={f.fecha + f.nombre}>
        {suAnio !== elDeAntes && (
          <li className="bg-zinc-50 px-4 py-1.5 text-xs font-semibold tabular-nums text-zinc-500">{suAnio}</li>
        )}
        <li className="flex items-center justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className="font-medium text-zinc-900 first-letter:uppercase">{fechaConDia(f.fecha)}</p>
            <p className="text-sm text-zinc-500">{f.nombre}</p>
          </div>
          {sePagaDoble(f.tipo) ? (
            <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              Se paga doble
            </span>
          ) : (
            <span className="shrink-0 rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600">
              Se paga simple
            </span>
          )}
        </li>
      </Fragment>
    );
  });

  const mes = vigenteEn(MESES_COMERCIO, periodoDeMes);
  // El bono por única vez no entra en la base: la circular lo deja afuera de los demás conceptos.
  const enComercio = (categoriaId: CategoriaComercioId) => {
    const s = calcularComercio({ mesId: mes.id, categoriaId, aniosAntiguedad: 0, jornadaFactor: 1, conPresentismo: true })!;
    return calcularFeriado({ forma: "mes", monto: s.bruto - s.asignacionExtraordinaria, feriados: 1 }).aCobrar;
  };
  const mesTexto = mes.etiqueta.toLowerCase();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      ORGANIZACION,
      articleSchema({
        titulo: "¿Cuánto se paga un feriado trabajado?",
        descripcion:
          "Cómo se paga un feriado trabajado y no trabajado según los artículos 166 a 170 de la Ley de Contrato de Trabajo, con calculadora por mes, por día y por hora y el calendario de los próximos feriados.",
        url: RUTA,
        modificado: LCT_FERIADOS.consultadoEl,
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
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">¿Cuánto se paga un feriado trabajado?</h1>
        <p className="text-zinc-600">El día como siempre y otro igual. Decinos cómo cobrás y te damos el número.</p>
      </header>

      <RespuestaPrimero actualizado={LCT_FERIADOS.consultadoEl}>
        <p>
          <strong>Se paga doble.</strong> Si cobrás por mes, tu sueldo ya incluye el feriado: por trabajarlo te suman{" "}
          <strong>un día más, que es el sueldo bruto dividido 25</strong>. Con {formatARS(SUELDO_EJEMPLO, 0)} son{" "}
          {formatARS(calcularFeriado({ forma: "mes", monto: SUELDO_EJEMPLO, feriados: 1 }).aCobrar, 0)}. El próximo
          feriado es el <strong>{fechaConDia(siguiente.fecha)}</strong> ({siguiente.nombre}).
        </p>
      </RespuestaPrimero>

      <CalculadoraFeriadoTrabajado />

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">Los próximos feriados y cómo se pagan</h2>
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
          <ul className="divide-y divide-zinc-100">{filas.slice(0, A_LA_VISTA)}</ul>
          <details className="ca-acordeon border-t border-zinc-100">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-emerald-700">
              Ver los {filas.length - A_LA_VISTA} que siguen
            </summary>
            <ul className="divide-y divide-zinc-100 border-t border-zinc-100">{filas.slice(A_LA_VISTA)}</ul>
          </details>
        </div>
        {incompletos.map((c) => (
          <p key={c.anio} className="text-sm text-zinc-500">
            Los días no laborables con fines turísticos de {c.anio} todavía no se publicaron.
            {c.sinResolver.map(
              (s) =>
                ` El ${fechaLarga(s.fechaOriginal)} (${s.nombre}) cae fin de semana y falta que el Gobierno confirme si lo corre.`,
            )}
          </p>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">Feriado y día no laborable no son lo mismo</h2>
        <p className="text-zinc-600">
          En un <strong>feriado</strong>, si trabajás te pagan doble. En un <strong>día no laborable</strong> (el Jueves
          Santo, los puentes turísticos) el empleador decide si se trabaja, salvo en bancos y seguros, y el día se paga
          simple (artículo 167). Si decide no abrir, igual lo cobrás.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">Si no lo trabajás, también se cobra</h2>
        <p className="text-zinc-600">
          Con sueldo mensual no cambia nada: cobrás el mes completo. Si cobrás por día o por hora, alcanza con cumplir una
          de estas dos condiciones (artículo 168):
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-zinc-600">
          <li>Trabajaste 48 horas o 6 jornadas para el mismo empleador en los 10 días hábiles anteriores.</li>
          <li>Trabajaste el día hábil anterior y volviste en alguno de los 5 días hábiles siguientes.</li>
        </ul>
        <p className="text-zinc-600">Si estabas con licencia por enfermedad o accidente, el feriado se paga igual (artículo 170).</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">Cuánto suma en comercio</h2>
        <p className="text-zinc-600">
          En {mesTexto}, a un Vendedor B con jornada completa y sin antigüedad cada feriado trabajado le suma{" "}
          <strong>{formatARS(enComercio("vendedor-b"), 0)}</strong> brutos. La cuenta usa el sueldo con el presentismo
          adentro, porque el presentismo es la doceava parte de todo lo que cobrás en el mes.
        </p>
        <details className="ca-acordeon rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <summary className="cursor-pointer font-semibold text-zinc-800">
            Ver las {CATEGORIAS_COMERCIO.length} categorías
          </summary>
          <dl className="mt-3 grid gap-x-8 text-sm sm:grid-cols-2">
            {CATEGORIAS_COMERCIO.map((c) => (
              <div key={c.id} className="flex justify-between gap-4 border-b border-zinc-100 py-2">
                <dt className="text-zinc-600">{c.nombre}</dt>
                <dd className="font-medium tabular-nums text-zinc-900">{formatARS(enComercio(c.id), 0)}</dd>
              </div>
            ))}
          </dl>
        </details>
        <p className="text-sm text-zinc-500">
          Con antigüedad es más:{" "}
          <Link href="/convenios/comercio" className="font-medium text-emerald-700 underline underline-offset-2">
            calculá tu sueldo de comercio
          </Link>{" "}
          y poné ese bruto arriba. El 26 de septiembre también cuenta como feriado para el sector:{" "}
          <Link href="/dia-del-empleado-de-comercio" className="font-medium text-emerald-700 underline underline-offset-2">
            Día del Empleado de Comercio
          </Link>
          .
        </p>
      </section>

      <PlanillaComercioCTA />

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">Preguntas frecuentes</h2>
        <div className="space-y-3">
          {faqs.map((f) => (
            <details key={f.q} className="ca-acordeon rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
              <summary className="cursor-pointer font-semibold text-zinc-800">{f.q}</summary>
              <p className="mt-2 text-sm text-zinc-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <FuentesOficiales
        verificadoEl={LCT_FERIADOS.consultadoEl}
        fuentes={[
          { nombre: "Ley de Contrato de Trabajo 20.744, artículos 155 y 166 a 170", url: LCT_FERIADOS.url },
          { nombre: FERIADOS_FUENTES.lista[0].nombre, url: FERIADOS_FUENTES.lista[0].url },
        ]}
      >
        También te puede servir:{" "}
        <Link href="/horas-extras" className="text-emerald-700 underline underline-offset-2">
          horas extras
        </Link>
        ,{" "}
        <Link href="/empleada-domestica" className="text-emerald-700 underline underline-offset-2">
          empleada doméstica
        </Link>{" "}
        y{" "}
        <Link href="/sueldo-neto" className="text-emerald-700 underline underline-offset-2">
          sueldo en mano
        </Link>
        .
      </FuentesOficiales>
    </article>
  );
}
