"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { normalizarRuta, rastrear } from "@/lib/rastreo";

const pesos = (n: number) => `$${n.toLocaleString("es-AR")}`;

const ERRORES: Record<string, string> = {
  email: "Revisá el mail: ahí te va a llegar cada planilla nueva.",
  error: "No pudimos abrir MercadoPago. Probá de nuevo en un minuto.",
  vencida: "Tu suscripción no está activa. Suscribite de nuevo para seguir recibiendo la planilla.",
};

export function OfertaSuscripcion({
  producto,
  nombre,
  mensual,
  precioUnico,
  escalas,
}: {
  producto: string;
  nombre: string;
  mensual: number;
  /** Lo que sale la planilla suelta: con esto se dice desde qué mes conviene. */
  precioUnico: number;
  /** Las últimas escalas reales del convenio, de la más vieja a la más nueva. */
  escalas: string[];
}) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ruta, setRuta] = useState("");
  const idEmail = useId();
  const mesesEquivalentes = Math.floor(precioUnico / mensual);

  useEffect(() => {
    const e = new URLSearchParams(location.search).get("suscripcion");
    if (e && ERRORES[e]) setError(ERRORES[e]);
    setRuta(normalizarRuta(location.pathname));
    const volver = () => setEnviando(false);
    window.addEventListener("pageshow", volver);
    return () => window.removeEventListener("pageshow", volver);
  }, []);

  function enviar(ev: FormEvent<HTMLFormElement>) {
    const email = new FormData(ev.currentTarget).get("email");
    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      ev.preventDefault();
      setError(ERRORES.email);
      return;
    }
    setError(null);
    setEnviando(true);
    rastrear("checkout", { producto: "suscripcion-planilla", valor: mensual, props: { plan: "mensual", planilla: producto } });
  }

  return (
    <section
      id="suscripcion"
      data-oferta="suscripcion-planilla"
      aria-labelledby={`${idEmail}-t`}
      className="ca-sus relative scroll-mt-6 overflow-hidden rounded-xl border border-zinc-900/10 bg-white p-5 sm:p-6"
    >
      <h2 id={`${idEmail}-t`} className="text-lg font-semibold tracking-tight text-zinc-900">
        ¿Preferís pagar menos hoy?
      </h2>
      <p className="mt-1.5 text-sm text-zinc-600">
        Llevate la misma planilla por <strong className="font-semibold text-zinc-900">{pesos(mensual)} al mes</strong>.
        La descargás ahora, te mandamos por mail cada escala nueva y la cancelás cuando quieras.
      </p>

      <ol className="ca-sus-linea mt-4 flex flex-wrap items-center gap-1.5 text-xs" aria-label={`Últimas escalas de ${nombre}`}>
        {escalas.map((e, i) => (
          <li key={e} style={{ ["--i" as string]: i }} className="ca-sus-chip flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800 ring-1 ring-emerald-600/15">
            <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3.5 8.5 6.5 11.5 12.5 5" />
            </svg>
            {e}
          </li>
        ))}
        <li style={{ ["--i" as string]: escalas.length }} className="ca-sus-chip flex shrink-0 items-center gap-1.5 rounded-full border border-dashed border-zinc-300 px-2.5 py-1 font-medium text-zinc-600">
          <span aria-hidden className="ca-sus-pulso relative size-1.5 rounded-full bg-emerald-500" />
          La próxima, a tu mail
        </li>
      </ol>

      <form action="/api/suscripcion/alta" method="post" onSubmit={enviar} className="mt-5">
        <input type="hidden" name="p" value={producto} />
        <input type="hidden" name="ruta" value={ruta} />
        <input type="text" name="sitio" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

        <input type="hidden" name="plan" value="mensual" />

        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <label htmlFor={idEmail} className="sr-only">
            Tu mail
          </label>
          <input
            id={idEmail}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            placeholder="tu@mail.com"
            aria-invalid={error === ERRORES.email || undefined}
            aria-describedby={error ? `${idEmail}-e` : undefined}
            className="h-12 w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-3.5 text-base text-zinc-900 [caret-color:auto] placeholder:text-zinc-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 aria-[invalid]:border-red-400"
          />
          <button
            type="submit"
            data-evento="cta_compra"
            data-producto="suscripcion-planilla"
            data-ubicacion="suscripcion-hero"
            aria-busy={enviando || undefined}
            className="h-12 rounded-lg bg-zinc-900 px-5 text-base font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.16)] transition-[background-color,transform,box-shadow] duration-200 ease-[var(--ease-snappy)] hover:-translate-y-px hover:bg-zinc-800 hover:shadow-[0_6px_16px_-6px_rgba(0,0,0,0.22)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 active:translate-y-px aria-busy:cursor-wait"
          >
            {enviando ? "Te llevamos a MercadoPago…" : `Empezar por ${pesos(mensual)}`}
          </button>
        </div>
      </form>

      <p id={`${idEmail}-e`} role="alert" className="mt-2 text-sm text-red-600 empty:hidden">
        {error}
      </p>
      <p className="mt-3 text-xs text-zinc-500">
        Se cobra mes a mes con MercadoPago y te das de baja con un toque desde cualquier mail. Si la vas a usar
        más de {mesesEquivalentes} meses, te conviene el pago único de {pesos(precioUnico)}.
      </p>
    </section>
  );
}
