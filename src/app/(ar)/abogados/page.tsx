import type { Metadata } from "next";
import Link from "next/link";
import { AltaEstudio } from "@/components/abogados/AltaEstudio";
import { panorama } from "@/lib/abogados/publico";
import { DIAS_GRACIA, PRECIO_MENSUAL, PRECIO_PRIMER_MES, PRODUCTO_EVENTO } from "@/lib/abogados/catalogo";
import { formatARS } from "@/lib/formato";

export const metadata: Metadata = {
  title: "Para estudios laboralistas: los casos de despido de tu provincia",
  description:
    "Un solo estudio laboralista por provincia recibe los pedidos de revisión de quienes calculan su despido en calcular.ar. Cuota fija mensual, sin comisión ni pago por contacto.",
  alternates: { canonical: "/abogados" },
};

const nf = new Intl.NumberFormat("es-AR");

function Ejemplo() {
  return (
    <div className="relative mx-auto w-full max-w-sm sm:rotate-[1.25deg]">
      <div className="rounded-[1.5rem] bg-zinc-900/[0.04] p-1.5 ring-1 ring-zinc-900/5">
        <div className="rounded-[1.125rem] bg-white p-5 shadow-[var(--shadow-flotante)]">
          <div className="flex items-center justify-between">
            <p className="text-[0.625rem] font-semibold uppercase tracking-[0.18em] text-emerald-700">Pedido de revisión · Córdoba</p>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[0.625rem] font-medium text-zinc-500">Ejemplo</span>
          </div>
          <p className="mt-2.5 text-lg font-semibold tracking-tight text-zinc-900">Mariana quiere que revisen su caso</p>
          <dl className="mt-4 space-y-2 text-sm">
            {[
              ["Caso", "Me despidieron sin causa"],
              ["Monto calculado", "$ 8.412.300"],
              ["Lo calculó en", "/indemnizacion"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-zinc-900/5 pb-2 last:border-0">
                <dt className="text-zinc-500">{k}</dt>
                <dd className="text-right font-semibold text-zinc-900">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex items-center gap-2">
            <span className="inline-flex min-h-9 items-center rounded-full bg-emerald-600 px-4 text-[13px] font-semibold text-white">Escribirle por WhatsApp</span>
            <span className="px-2 text-[13px] font-semibold text-emerald-700">Lo tomo →</span>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-zinc-500">Así te llega cada pedido, al instante, a tu mail.</p>
    </div>
  );
}

export default async function AbogadosPage() {
  const p = await panorama();
  const libres = 24 - p.tomadas.length;

  return (
    <article className="space-y-16" data-oferta={PRODUCTO_EVENTO}>
      <header className="relative grid items-center gap-10 overflow-hidden rounded-[2rem] bg-[radial-gradient(90%_70%_at_0%_0%,rgba(16,185,129,0.10),transparent_60%),linear-gradient(180deg,#fff,#fafaf9)] px-5 py-10 ring-1 ring-zinc-900/5 sm:px-10 sm:py-14 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-emerald-700">Para estudios laboralistas</p>
          <h1 className="mt-3 max-w-xl text-[2rem] font-bold leading-[1.06] tracking-tight text-balance text-zinc-950 sm:text-[2.75rem]">
            Quien calcula su despido en tu provincia, te escribe a vos
          </h1>
          <p className="mt-4 max-w-lg text-lg leading-relaxed text-zinc-600">
            Un solo estudio por provincia. Cuota fija por mes, sin comisión y sin pago por contacto.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a
              href="#alta"
              className="group inline-flex min-h-11 items-center gap-2.5 rounded-full bg-zinc-950 py-1.5 pl-5 pr-1.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.16)] transition-[transform,box-shadow] duration-200 ease-[var(--ease-snappy)] hover:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 active:scale-[0.98]"
            >
              Ver provincias libres
              <span className="grid size-8 place-items-center rounded-full bg-white/15 transition-transform duration-300 ease-[var(--ease-snappy)] group-hover:translate-y-0.5">
                <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4">
                  <path d="M10 4.5v11m0 0-4-4m4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </a>
            <p className="text-sm text-zinc-500">
              Primer mes <span className="font-semibold text-zinc-900">{formatARS(PRECIO_PRIMER_MES, 0)}</span>
            </p>
          </div>
          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-zinc-900/[0.07] pt-6">
            <div>
              <dt className="text-xs text-zinc-500">Visitas a despido en 30 días</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-zinc-950">{p.visitasDespido ? nf.format(p.visitasDespido) : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Provincias libres</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-zinc-950">{libres} de 24</dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Desde, por mes</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-zinc-950">{formatARS(PRECIO_MENSUAL.b, 0)}</dd>
            </div>
          </dl>
        </div>
        <Ejemplo />
      </header>

      <section className="grid gap-8 lg:grid-cols-[1fr_1.3fr]">
        <h2 className="text-2xl font-bold tracking-tight text-balance text-zinc-950">Publicidad con tarifa fija, como manda el Código de Ética</h2>
        <div className="space-y-4 text-[15px] leading-relaxed text-zinc-600">
          <p>
            El Código de Ética del Colegio Público de la Abogacía de la Capital Federal le pide al abogado no captar asuntos por
            intermediarios ni usar «gestores o corredores» (arts. 16 y 17) y publicitar con mesura (art. 10, inc. f). Por eso
            calcular.ar no cobra por contacto, ni por caso, ni un porcentaje: tu estudio paga un espacio de publicidad a precio fijo,
            lleguen los pedidos que lleguen.
          </p>
          <p>
            Es la persona la que elige pedir la revisión y deja su permiso expreso para que le escribas. No le prometemos resultados
            ni le damos asesoramiento: eso lo hacés vos, con tu matrícula. Las reglas de tu colegio sobre publicidad siguen siendo
            tuyas; si tu colegio local exige algo más, revisalo antes de darte de alta.
          </p>
          <p className="text-sm text-zinc-500">
            No garantizamos una cantidad de pedidos: depende de cuánta gente de tu provincia calcule su despido ese mes.
          </p>
        </div>
      </section>

      <div id="alta" className="scroll-mt-20">
        <AltaEstudio tomadas={p.tomadas.map((t) => ({ provincia: t.provincia, nombre: t.nombre }))} demanda={p.demanda} />
      </div>

      <section id="condiciones" className="scroll-mt-20 space-y-4">
        <h2 className="text-xl font-bold tracking-tight text-zinc-900">Condiciones para estudios</h2>
        <ul className="space-y-2.5 text-sm leading-relaxed text-zinc-600">
          <li>Hay un solo estudio por provincia. La provincia es del primero que paga y la conserva mientras renueve.</li>
          <li>
            El pago es por 30 días. El primer mes cuesta {formatARS(PRECIO_PRIMER_MES, 0)}; después, {formatARS(PRECIO_MENSUAL.a, 0)} en la
            Ciudad y la Provincia de Buenos Aires y {formatARS(PRECIO_MENSUAL.b, 0)} en el resto. Ese precio no depende de la cantidad de
            pedidos ni del resultado de ningún caso.
          </li>
          <li>Unos días antes del vencimiento te mandamos el link para renovar. Si no renovás, tenés {DIAS_GRACIA} días de gracia y después la provincia queda libre.</li>
          <li>
            Los datos de cada persona son para contactarla por el caso que pidió revisar. No se pueden usar para otra cosa, ni cederse, ni
            sumarse a listas de difusión (Ley 25.326).
          </li>
          <li>
            La primera revisión es sin cargo para la persona: así se lo decimos. Lo que acuerden después es entre el estudio y su
            cliente.
          </li>
          <li>Declarás que la matrícula que cargaste está vigente. Si no lo está, damos de baja el espacio sin devolución.</li>
          <li>
            Para cambiar el mail, pausar o darte de baja, escribinos a{" "}
            <a href="mailto:soporte@calcular.ar" className="font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-2">
              soporte@calcular.ar
            </a>
            . Más sobre cómo tratamos los datos en la{" "}
            <Link href="/privacidad#abogados" className="font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-2">
              política de privacidad
            </Link>
            .
          </li>
        </ul>
      </section>
    </article>
  );
}
