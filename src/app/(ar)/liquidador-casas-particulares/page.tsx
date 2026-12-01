import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JsonLd } from "@/components/JsonLd";
import { FormAlta } from "@/components/liquidador/FormAlta";
import { ORGANIZACION } from "@/lib/schema";
import { LIQUIDADOR } from "@/data/liquidador-casas";
import { vigenciaCasas } from "@/data/casas-particulares";
import { VIGENCIA_APORTES } from "@/data/aportes-casas-particulares";

export const revalidate = 86400;

const precio = `$${LIQUIDADOR.precioMensual.toLocaleString("es-AR")}`;

export const metadata: Metadata = {
  title: "Recibo de sueldo de empleada doméstica, todos los meses por mail",
  description: `Cargás a tu empleada una vez y cada mes te llega el recibo en PDF con la escala oficial, el aguinaldo, las vacaciones y el vencimiento de ARCA. Primer recibo gratis; después ${precio} por mes.`,
  alternates: { canonical: LIQUIDADOR.ruta },
  openGraph: {
    images: [{ url: `/og?t=${encodeURIComponent("Recibo de sueldo, solo")}&s=${encodeURIComponent("Tu empleada doméstica, liquidada cada mes")}`, width: 1200, height: 630 }],
  },
};

const MESES = [
  { titulo: "El recibo, listo para firmar", texto: "PDF con básico, antigüedad y horas, con la escala del mes. Lo imprimís por duplicado." },
  { titulo: "Aguinaldo y vacaciones", texto: "En junio y diciembre el recibo trae el aguinaldo. Desde octubre, los días de vacaciones que le tocan." },
  { titulo: "Lo que va a ARCA y cuándo vence", texto: "Obra social, jubilación y ART, con la fecha exacta. Y un recordatorio unos días antes." },
  { titulo: "La liquidación final", texto: "Si la relación termina, despido, renuncia o acuerdo: el PDF con cada concepto." },
];

const crearFaq = () => [
  {
    q: "¿ARCA no lo hace gratis?",
    a: "ARCA emite el recibo electrónico, pero el sueldo lo cargás vos: tenés que saber cuánto corresponde con la escala del mes, la antigüedad y el aguinaldo. El liquidador te da ese número, en un PDF para firmar, y te avisa cuándo vencen los aportes.",
  },
  {
    q: "¿De dónde salen los montos?",
    a: `De los anexos de la ${vigenciaCasas().resolucion} (${vigenciaCasas().boletinOficial}), rectificada por la ${vigenciaCasas().rectificadaPor}, y de la tabla de aportes de ARCA de ${VIGENCIA_APORTES.mesVigente}. Son los mismos números de la calculadora gratis de empleada doméstica, y cada recibo dice qué anexo usó.`,
  },
  {
    q: "¿Y si sale una escala nueva?",
    a: "El recibo del mes siguiente ya sale con ella. Mientras la Comisión no fije una nueva, rige la última publicada y el recibo lo aclara.",
  },
  {
    q: "¿Cómo cancelo?",
    a: "Desde tu panel, con un toque. También podés borrar tus datos y los de tu empleada cuando quieras.",
  },
  {
    q: "¿Le pago más que el mínimo, sirve igual?",
    a: "Sí. Cargás el sueldo acordado y el recibo usa ese, salvo que la escala lo supere: en ese caso manda la escala.",
  },
];

export default function LiquidadorPage() {
  const FAQ = crearFaq();
  return (
    <article className="space-y-16 [--fondo-recibo:#f6f7f6]">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            ORGANIZACION,
            {
              "@type": "Service",
              name: LIQUIDADOR.titulo,
              url: `https://calcular.ar${LIQUIDADOR.ruta}`,
              areaServed: "AR",
              offers: { "@type": "Offer", price: String(LIQUIDADOR.precioMensual), priceCurrency: "ARS" },
            },
            {
              "@type": "FAQPage",
              mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
            },
          ],
        }}
      />

      <section className="relative -mx-4 overflow-hidden rounded-[2rem] bg-[radial-gradient(120%_80%_at_0%_0%,#ecfdf5_0%,#f6f7f6_45%,#f4f4f5_100%)] px-4 pb-10 pt-10 ring-1 ring-zinc-900/[0.05] sm:-mx-6 sm:px-6 sm:pt-12">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(24,24,27,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(24,24,27,0.035)_1px,transparent_1px)] bg-[size:28px_28px] [mask-image:radial-gradient(70%_60%_at_70%_30%,black,transparent)]" />
        <header className="relative max-w-2xl">
          <p className="text-sm font-semibold text-emerald-700">Para quien emplea en casas particulares</p>
          <h1 className="mt-3 text-[2.35rem] font-bold leading-[1.05] tracking-[-0.03em] text-zinc-900 sm:text-5xl">
            El recibo de tu empleada, todos los meses, sin hacer cuentas
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-zinc-600">
            Cargala una vez. Mirá cómo queda su recibo y te mandamos el primero gratis.
          </p>
        </header>
        <div className="relative mt-10">
          <Suspense fallback={<div className="h-[34rem] rounded-2xl bg-white/50" />}>
            <FormAlta />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="cada-mes" className="grid gap-10 lg:grid-cols-[18rem_1fr]">
        <h2 id="cada-mes" className="text-2xl font-bold tracking-tight text-zinc-900">Qué te llega cada mes</h2>
        <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {MESES.map((m) => (
            <div key={m.titulo} className="border-t border-zinc-900/10 pt-4">
              <dt className="font-semibold text-zinc-900">{m.titulo}</dt>
              <dd className="mt-1.5 text-[15px] leading-relaxed text-zinc-600">{m.texto}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="precio" className="overflow-hidden rounded-3xl bg-zinc-900 px-6 py-10 text-white sm:px-10">
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
          <div>
            <h2 id="precio" className="text-2xl font-bold tracking-tight">
              {precio} por mes. El primer recibo, gratis.
            </h2>
            <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-zinc-300">
              Menos que una hora de su trabajo. Se paga con Mercado Pago y se cancela desde tu panel cuando quieras.
            </p>
          </div>
          <a
            href="#liq-trabajadora"
            data-evento="cta_compra"
            data-producto={LIQUIDADOR.slug}
            data-ubicacion="precio"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-6 text-[15px] font-semibold text-zinc-900 transition-[transform,background-color] duration-200 ease-[var(--ease-fluid)] hover:-translate-y-px hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30 active:translate-y-0"
          >
            Probar con mi empleada
          </a>
        </div>
      </section>

      <section aria-labelledby="preguntas" className="grid gap-10 lg:grid-cols-[18rem_1fr]">
        <h2 id="preguntas" className="text-2xl font-bold tracking-tight text-zinc-900">Preguntas</h2>
        <div className="divide-y divide-zinc-900/10 border-y border-zinc-900/10">
          {FAQ.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-zinc-900 [&::-webkit-details-marker]:hidden">
                {f.q}
                <span aria-hidden className="text-zinc-400 transition-transform duration-200 group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-[15px] leading-relaxed text-zinc-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <p className="text-sm text-zinc-500">
        ¿Ya tenés cuenta?{" "}
        <Link href={`/login?next=${encodeURIComponent(LIQUIDADOR.rutaPanel)}`} className="font-medium text-emerald-700 underline-offset-4 hover:underline">
          Entrá a tu panel
        </Link>
        . ¿Sólo querés ver la escala? Está en la{" "}
        <Link href="/empleada-domestica" className="font-medium text-emerald-700 underline-offset-4 hover:underline">
          calculadora de empleada doméstica
        </Link>
        .
      </p>
    </article>
  );
}
