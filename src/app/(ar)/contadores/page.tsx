import type { Metadata } from "next";
import Link from "next/link";
import { CATALOGO } from "@/lib/mp";
import { CONVENIOS, escala, mesPorDefecto, type Escala } from "@/lib/contadores/escalas";
import { PLANES, PLANES_PAGOS, precioARS } from "@/lib/contadores/planes";
import { diaAR } from "@/lib/hora-argentina";
import { openGraphDe } from "@/lib/seo";
import { BotonPlan, VistaOferta } from "./_cliente";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Plan para contadores: escalas de convenios y planillas al día",
  description:
    "Escalas de Comercio, UOCRA y Camioneros verificadas contra la fuente oficial, todas las planillas de liquidación, tus clientes en una cuenta, aviso de paritarias y API de escalas. Desde $14.900 por mes.",
  alternates: { canonical: "/contadores" },
  openGraph: openGraphDe({
    ruta: "/contadores",
    titulo: "Plan para contadores y estudios",
    bajada: "Escalas verificadas, planillas al día y API",
  }),
};

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const mesCorto = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;

const pesos = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 0 });

function Ficha({ e }: { e: Escala }) {
  const total = e.basico + e.sumas_no_remunerativas.reduce((s, x) => s + x.monto, 0);
  return (
    <div className="relative rounded-[22px] bg-white p-1.5 shadow-[var(--shadow-flotante)] motion-safe:animate-[ca-col_0.7s_var(--ease-fluid)_0.12s_backwards]">
      <div className="rounded-[18px] border border-zinc-900/[0.06] bg-gradient-to-b from-white to-stone-50 p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[13px] font-medium text-zinc-500">
              {e.cct} · {e.mes_etiqueta}
            </p>
            <p className="mt-1 text-lg font-semibold tracking-tight text-zinc-900">{e.categoria.nombre}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/15">
            <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
            Verificada
          </span>
        </div>
        <dl className="mt-6 space-y-3 text-[15px]">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-zinc-600">Básico</dt>
            <dd className="font-semibold tabular-nums text-zinc-900">${pesos(e.basico)}</dd>
          </div>
          {e.sumas_no_remunerativas.map((s) => (
            <div key={s.concepto} className="flex items-baseline justify-between gap-4">
              <dt className="text-zinc-600">{s.concepto}</dt>
              <dd className="font-semibold tabular-nums text-zinc-900">${pesos(s.monto)}</dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-4 border-t border-dashed border-zinc-900/10 pt-3">
            <dt className="font-medium text-zinc-900">Total de escala</dt>
            <dd className="text-2xl font-semibold tracking-tight tabular-nums text-zinc-900">${pesos(total)}</dd>
          </div>
        </dl>
        <a
          href={e.fuentes[0].url}
          target="_blank"
          rel="noopener"
          className="mt-6 block rounded-xl bg-zinc-900/[0.03] p-3.5 text-[13px] leading-snug text-zinc-600 outline-none transition-colors hover:bg-zinc-900/[0.06] focus-visible:shadow-[var(--ca-ring)]"
        >
          <span className="font-medium text-zinc-900">Fuente:</span> {e.fuentes[0].nombre}
          <span className="mt-1 block text-zinc-500">Verificada el {e.verificado_el} ↗</span>
        </a>
      </div>
    </div>
  );
}

export default function ContadoresPage() {
  const hoy = diaAR().slice(0, 7);
  const comercio = CONVENIOS[0];
  const ejemplo = escala({ convenio: "comercio", categoria: "vendedor-b", mes: mesPorDefecto(comercio, hoy) }, hoy);
  const ficha = ejemplo.ok ? ejemplo.escala : null;
  const filas = CONVENIOS.map((c) => {
    const r = escala({ convenio: c.id, categoria: c.categorias[0].id }, hoy);
    return { c, e: r.ok ? r.escala : null };
  });
  const planillas = CATALOGO.filter((p) => p.entrega === "xlsx");
  const muestraApi = ficha
    ? JSON.stringify(
        { data: { convenio: ficha.convenio, categoria: ficha.categoria, mes: ficha.mes, unidad: ficha.unidad, basico: ficha.basico, sumas_no_remunerativas: ficha.sumas_no_remunerativas, fuentes: [ficha.fuentes[0]], verificado_el: ficha.verificado_el } },
        null,
        2,
      )
    : "";

  return (
    <main className="bg-[var(--ca-papel)]">
      <VistaOferta />

      <section className="relative overflow-hidden border-b border-zinc-900/[0.06]">
        <div aria-hidden className="ca-cuadricula pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:pb-28 lg:pt-24">
          <div className="motion-safe:animate-[ca-col_0.6s_var(--ease-fluid)_backwards]">
            <p className="text-sm font-semibold text-emerald-700">Para contadores y estudios</p>
            <h1 className="mt-4 text-display font-semibold text-zinc-900 [text-wrap:balance]">
              La escala nueva, el día que sale la paritaria.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-600 [text-wrap:pretty]">
              Escalas verificadas contra la circular oficial, todas las planillas de liquidación y tus clientes en una sola cuenta.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <a
                href="#planes"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-zinc-900 px-6 text-[15px] font-semibold text-white outline-none transition-[background-color,transform] duration-200 ease-[var(--ease-snappy)] hover:bg-zinc-800 focus-visible:shadow-[var(--ca-ring)] active:scale-[0.98]"
              >
                Ver planes desde {precioARS(PLANES.inicial.precio)}
              </a>
              <Link
                href="/contadores/api"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-6 text-[15px] font-semibold text-zinc-900 ring-1 ring-zinc-900/10 outline-none transition-[background-color,transform] duration-200 ease-[var(--ease-snappy)] hover:bg-zinc-50 focus-visible:shadow-[var(--ca-ring)] active:scale-[0.98]"
              >
                API de escalas gratis
              </Link>
            </div>
          </div>
          {ficha && <Ficha e={ficha} />}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-24">
        <h2 className="max-w-2xl text-titular font-semibold text-zinc-900">Lo que ya está cargado hoy</h2>
        <div className="mt-10 overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-alzada)] ring-1 ring-zinc-900/[0.05]">
          <table className="w-full text-left text-[15px]">
            <thead className="bg-stone-50 text-[13px] text-zinc-500">
              <tr>
                <th scope="col" className="px-5 py-3 font-medium">Convenio</th>
                <th scope="col" className="hidden px-5 py-3 font-medium sm:table-cell">Meses</th>
                <th scope="col" className="px-5 py-3 font-medium">Hasta</th>
                <th scope="col" className="hidden px-5 py-3 font-medium md:table-cell">Fuente oficial</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900/[0.05]">
              {filas.map(({ c, e }) => (
                <tr key={c.id}>
                  <td className="px-5 py-4">
                    <Link href={c.pagina} className="font-semibold text-zinc-900 underline-offset-4 hover:underline">
                      {c.nombre}
                    </Link>
                    <span className="block text-[13px] text-zinc-500">{c.cct} · {c.categorias.length} categorías</span>
                  </td>
                  <td className="hidden px-5 py-4 tabular-nums text-zinc-700 sm:table-cell">{c.meses.length}</td>
                  <td className="px-5 py-4 font-medium tabular-nums text-zinc-900">{mesCorto(c.meses[c.meses.length - 1])}</td>
                  <td className="hidden max-w-xs px-5 py-4 text-[13px] text-zinc-600 md:table-cell">
                    {e && (
                      <a href={e.fuentes[0].url} target="_blank" rel="noopener" className="line-clamp-2 underline-offset-4 hover:underline">
                        {e.fuentes[0].nombre}
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-sm text-zinc-500">Cada número sale de la circular o la planilla firmada del gremio. Nunca de un blog.</p>
      </section>

      <section id="planes" className="scroll-mt-20 border-y border-zinc-900/[0.06] bg-white">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-24">
          <h2 className="text-titular font-semibold text-zinc-900">Un plan por el tamaño de tu cartera</h2>
          <p className="mt-3 text-zinc-600">Pago mensual por MercadoPago. Cancelás cuando quieras desde tu cuenta.</p>
          <div className="mt-12 grid gap-5 lg:grid-cols-3 lg:items-stretch">
            {PLANES_PAGOS.map((p) => {
              const destacado = p.id === "estudio";
              return (
                <div
                  key={p.id}
                  className={`flex flex-col rounded-[22px] p-7 ${
                    destacado ? "bg-zinc-900 text-white shadow-[var(--shadow-flotante)] lg:-my-3 lg:py-10" : "bg-[var(--ca-papel)] text-zinc-900 ring-1 ring-zinc-900/[0.06]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold">{p.nombre}</h3>
                    {destacado && <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">Para estudios</span>}
                  </div>
                  <p className={`mt-1 text-sm ${destacado ? "text-zinc-400" : "text-zinc-500"}`}>{p.paraQuien}</p>
                  <p className="mt-7 flex items-baseline gap-1.5">
                    <span className="text-4xl font-semibold tracking-tight tabular-nums">{precioARS(p.precio)}</span>
                    <span className={destacado ? "text-zinc-400" : "text-zinc-500"}>/ mes</span>
                  </p>
                  <ul className={`mt-7 flex-1 space-y-3 text-[15px] ${destacado ? "text-zinc-200" : "text-zinc-700"}`}>
                    <li>Hasta <strong className={destacado ? "text-white" : "text-zinc-900"}>{p.clientes} clientes</strong></li>
                    <li>Las {planillas.length} planillas, siempre con la última escala</li>
                    <li>Mail el día que sale una paritaria</li>
                    <li>API: {p.pedidosApi.toLocaleString("es-AR")} consultas por mes</li>
                  </ul>
                  <div className="mt-8">
                    <BotonPlan plan={p.id} destacado={!destacado}>
                      Empezar con {p.nombre}
                    </BotonPlan>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-8 text-sm text-zinc-500">
            Cada cobro te llega con el comprobante de MercadoPago. Una planilla suelta cuesta {precioARS(14_900)}: con dos convenios, el plan ya se paga solo.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:py-24">
        <div>
          <h2 className="text-titular font-semibold text-zinc-900">Las escalas, adentro de tu sistema</h2>
          <p className="mt-4 text-zinc-600 [text-wrap:pretty]">
            Una consulta por convenio, categoría y mes. Responde el básico, las sumas no remunerativas, la fuente y la fecha de verificación.
          </p>
          <p className="mt-4 text-zinc-600">
            Gratis hasta {PLANES.gratis.pedidosApi} consultas por mes, sin tarjeta.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/contadores/api"
              className="inline-flex min-h-11 items-center rounded-xl bg-zinc-900 px-5 text-sm font-semibold text-white outline-none transition-[background-color,transform] duration-200 hover:bg-zinc-800 focus-visible:shadow-[var(--ca-ring)] active:scale-[0.98]"
            >
              Leer la documentación
            </Link>
            <Link
              href="/contadores/widget"
              className="inline-flex min-h-11 items-center rounded-xl bg-white px-5 text-sm font-semibold text-zinc-900 ring-1 ring-zinc-900/10 outline-none transition-[background-color,transform] duration-200 hover:bg-zinc-50 focus-visible:shadow-[var(--ca-ring)] active:scale-[0.98]"
            >
              Widget gratis para tu web
            </Link>
          </div>
        </div>
        <div className="overflow-hidden rounded-[20px] bg-zinc-950 shadow-[var(--shadow-flotante)]">
          <div className="border-b border-white/10 px-5 py-3 font-mono text-[12.5px] text-zinc-400">
            GET /api/v1/escalas?convenio=comercio&amp;categoria=vendedor-b
          </div>
          <pre className="max-h-[420px] overflow-auto p-5 font-mono text-[12.5px] leading-relaxed text-emerald-200/90">{muestraApi}</pre>
        </div>
      </section>

      <section className="border-t border-zinc-900/[0.06] bg-white">
        <div className="mx-auto max-w-3xl px-5 py-20 sm:px-8">
          <h2 className="text-titular font-semibold text-zinc-900">Preguntas</h2>
          <div className="mt-8 divide-y divide-zinc-900/[0.07]">
            {[
              ["¿Las escalas no son públicas?", "Sí, pero salen en PDFs de cada gremio, con tablas por zona y sumas que cambian de naturaleza mes a mes. Las cargamos, las cruzamos con la homologación y te mostramos de dónde sale cada número."],
              ["¿Qué pasa si mi cliente tiene otro convenio?", "Lo cargás igual en tu cuenta. Los convenios con escala verificada son los de la tabla de arriba; cuando sumamos uno, te avisamos."],
              ["¿Cómo me entero de una paritaria?", "El día que cargamos una escala nueva de un convenio de tus clientes te llega un mail, y las planillas de tu cuenta ya bajan actualizadas."],
              ["¿Puedo cancelar?", "Sí, desde tu cuenta, cuando quieras. Seguís con el plan hasta que termina el mes que pagaste."],
            ].map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[17px] font-semibold text-zinc-900 outline-none focus-visible:shadow-[var(--ca-ring)]">
                  {q}
                  <span aria-hidden className="text-xl text-zinc-400 transition-transform duration-300 ease-[var(--ease-fluid)] group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-zinc-600">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
