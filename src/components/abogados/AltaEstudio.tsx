"use client";

import { useId, useState } from "react";
import { formatARS } from "@/lib/formato";
import { rastrear } from "@/lib/rastreo";
import { PRECIO_MENSUAL, PRECIO_PRIMER_MES, PRODUCTO_EVENTO, PROVINCIAS, TERMINOS_VERSION, provincia } from "@/lib/abogados/catalogo";

type Tomada = { provincia: string; nombre: string };

const campo =
  "mt-1.5 block w-full rounded-xl border-0 bg-white px-3.5 py-2.5 text-[15px] text-zinc-900 ring-1 ring-inset ring-zinc-900/10 transition-shadow duration-200 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-600";
const etiqueta = "block text-[13px] font-medium text-zinc-700";

export function AltaEstudio({ tomadas, demanda }: { tomadas: Tomada[]; demanda: Record<string, number> }) {
  const id = useId();
  const ocupadas = new Map(tomadas.map((t) => [t.provincia, t.nombre]));
  const [prov, setProv] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [acepta, setAcepta] = useState(false);
  const elegida = provincia(prov);

  function elegir(slug: string) {
    setProv(slug);
    setError("");
    document.getElementById(`${id}-form`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const f = new FormData(e.currentTarget);
    if (!prov) return setError("Elegí la provincia.");
    if (!acepta) return setError("Para seguir tenés que aceptar las condiciones.");
    setEnviando(true);
    rastrear("cta_compra", { producto: PRODUCTO_EVENTO, props: { ubicacion: "alta-estudio" } });
    try {
      const res = await fetch("/api/abogados/estudio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(f.entries()), provincia: prov, terminos: TERMINOS_VERSION }),
      });
      const j = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !j.url) {
        setError(j.error ?? "No pudimos seguir. Probá de nuevo en un minuto.");
        setEnviando(false);
        return;
      }
      rastrear("checkout", { producto: PRODUCTO_EVENTO, props: { ubicacion: "alta-estudio" } });
      window.location.assign(j.url);
    } catch {
      setError("Se cortó la conexión. Probá de nuevo.");
      setEnviando(false);
    }
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby={`${id}-mapa`} className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id={`${id}-mapa`} className="text-xl font-bold tracking-tight text-zinc-900">
            Elegí tu provincia
          </h2>
          <p className="flex items-center gap-4 text-xs text-zinc-500">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-emerald-500" aria-hidden /> Libre
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-zinc-300" aria-hidden /> Tomada
            </span>
          </p>
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {PROVINCIAS.map((p) => {
            const duenio = ocupadas.get(p.slug);
            const activa = prov === p.slug;
            const pedidos = demanda[p.slug] ?? 0;
            return (
              <li key={p.slug}>
                <button
                  type="button"
                  disabled={!!duenio}
                  onClick={() => elegir(p.slug)}
                  aria-pressed={activa}
                  className={`group flex h-full w-full flex-col items-start rounded-2xl px-3.5 py-3 text-left ring-1 ring-inset transition-[background-color,box-shadow,transform] duration-200 ease-[var(--ease-snappy)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100 ${
                    activa
                      ? "bg-zinc-950 text-white ring-zinc-950"
                      : duenio
                        ? "bg-zinc-50 text-zinc-400 ring-zinc-900/5"
                        : "bg-white text-zinc-900 ring-zinc-900/10 hover:-translate-y-px hover:shadow-[var(--shadow-alzada)]"
                  }`}
                >
                  <span className="flex w-full items-center justify-between gap-2 text-sm font-semibold">
                    {p.nombre}
                    <span className={`size-2 shrink-0 rounded-full ${duenio ? "bg-zinc-300" : "bg-emerald-500"}`} aria-hidden />
                  </span>
                  <span className={`mt-1 text-xs ${activa ? "text-zinc-300" : "text-zinc-500"}`}>
                    {duenio
                      ? duenio
                      : `${formatARS(PRECIO_MENSUAL[p.zona], 0)} por mes${pedidos > 0 ? ` · ${pedidos} pedido${pedidos === 1 ? "" : "s"} en 90 días` : ""}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section id={`${id}-form`} aria-labelledby={`${id}-alta`} className="scroll-mt-24 rounded-[1.75rem] bg-zinc-900/[0.035] p-1.5 ring-1 ring-zinc-900/5">
        <div className="grid overflow-hidden rounded-[calc(1.75rem-0.375rem)] bg-zinc-50 lg:grid-cols-[1fr_19rem]">
          <form onSubmit={enviar} noValidate className="space-y-4 p-5 sm:p-7">
            <h2 id={`${id}-alta`} className="text-xl font-bold tracking-tight text-zinc-900">
              {elegida ? `Alta en ${elegida.nombre}` : "Datos del estudio"}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={`${id}-nom`} className={etiqueta}>Nombre del estudio</label>
                <input id={`${id}-nom`} name="nombre" required maxLength={120} autoComplete="organization" className={campo} />
              </div>
              <div>
                <label htmlFor={`${id}-res`} className={etiqueta}>Quién atiende los pedidos</label>
                <input id={`${id}-res`} name="responsable" required maxLength={120} autoComplete="name" className={campo} />
              </div>
              <div>
                <label htmlFor={`${id}-mat`} className={etiqueta}>Matrícula (tomo y folio)</label>
                <input id={`${id}-mat`} name="matricula" required maxLength={60} className={campo} placeholder="T° 120 F° 345" />
              </div>
              <div>
                <label htmlFor={`${id}-col`} className={etiqueta}>Colegio</label>
                <input id={`${id}-col`} name="colegio" required maxLength={120} className={campo} placeholder="CPACF, CALP, Colegio de Córdoba…" />
              </div>
              <div>
                <label htmlFor={`${id}-mail`} className={etiqueta}>Mail donde llegan los pedidos</label>
                <input id={`${id}-mail`} name="email" type="email" required maxLength={254} autoComplete="email" className={campo} />
              </div>
              <div>
                <label htmlFor={`${id}-wa`} className={etiqueta}>WhatsApp del estudio</label>
                <input id={`${id}-wa`} name="whatsapp" type="tel" inputMode="tel" required maxLength={20} autoComplete="tel" className={campo} placeholder="11 2345 6789" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor={`${id}-prov`} className={etiqueta}>Provincia</label>
                <select id={`${id}-prov`} value={prov} onChange={(e) => setProv(e.target.value)} required className={campo}>
                  <option value="" disabled>Elegí una</option>
                  {PROVINCIAS.filter((p) => !ocupadas.has(p.slug)).map((p) => (
                    <option key={p.slug} value={p.slug}>{p.nombre}</option>
                  ))}
                </select>
              </div>
            </div>
            <label className="flex cursor-pointer gap-3 text-[13px] leading-relaxed text-zinc-600">
              <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-emerald-600" />
              <span>
                Declaro que la matrícula está vigente y acepto las{" "}
                <a href="#condiciones" className="font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-2">condiciones para estudios</a>.
              </span>
            </label>
            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={enviando}
              className="group inline-flex min-h-11 items-center gap-2.5 rounded-full bg-emerald-600 py-1.5 pl-5 pr-1.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.16)] transition-[background-color,transform] duration-200 ease-[var(--ease-snappy)] hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 active:scale-[0.98] disabled:cursor-wait disabled:opacity-80"
            >
              {enviando ? "Abriendo MercadoPago" : "Pagar el primer mes"}
              <span className="grid size-8 place-items-center rounded-full bg-white/15">
                <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4">
                  <path d="M4.5 10h11m0 0-4-4m4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </button>
          </form>
          <aside className="border-t border-zinc-900/5 bg-white p-5 sm:p-7 lg:border-l lg:border-t-0">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-emerald-700">Lo que pagás</p>
            <p className="mt-3 text-4xl font-bold tracking-tight text-zinc-900 tabular-nums">{formatARS(PRECIO_PRIMER_MES, 0)}</p>
            <p className="mt-1 text-sm text-zinc-600">el primer mes</p>
            <dl className="mt-5 space-y-2.5 border-t border-zinc-900/5 pt-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Después, por mes</dt>
                <dd className="font-semibold tabular-nums text-zinc-900">
                  {elegida ? formatARS(PRECIO_MENSUAL[elegida.zona], 0) : `${formatARS(PRECIO_MENSUAL.b, 0)} a ${formatARS(PRECIO_MENSUAL.a, 0)}`}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Por pedido o por caso</dt>
                <dd className="font-semibold text-zinc-900">Nada</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Permanencia</dt>
                <dd className="font-semibold text-zinc-900">Ninguna</dd>
              </div>
            </dl>
            <p className="mt-5 text-xs leading-relaxed text-zinc-500">
              Pagás mes a mes por MercadoPago. Si no renovás, dejás de recibir pedidos y no se cobra nada más.
            </p>
          </aside>
        </div>
      </section>
    </div>
  );
}
