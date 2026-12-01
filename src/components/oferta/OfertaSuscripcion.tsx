"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { normalizarRuta, rastrear } from "@/lib/rastreo";

type Plan = "mensual" | "anual";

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
  anual,
  escalas,
}: {
  producto: string;
  nombre: string;
  mensual: number;
  anual: number;
  /** Las últimas escalas reales del convenio, de la más vieja a la más nueva. */
  escalas: string[];
}) {
  const [plan, setPlan] = useState<Plan>("mensual");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ruta, setRuta] = useState("");
  const idEmail = useId();
  const ahorro = mensual * 12 - anual;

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
    rastrear("checkout", { producto: "suscripcion-planilla", valor: plan === "anual" ? anual : mensual, props: { plan, planilla: producto } });
  }

  return (
    <section
      id="suscripcion"
      data-oferta="suscripcion-planilla"
      aria-labelledby={`${idEmail}-t`}
      className="ca-sus relative mt-3 scroll-mt-6 overflow-hidden rounded-xl border border-zinc-900/10 bg-white p-5 sm:p-6"
    >
      <h2 id={`${idEmail}-t`} className="text-lg font-semibold tracking-tight text-zinc-900">
        O que te llegue sola cada escala nueva
      </h2>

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

      <form action="/api/suscripcion/alta" method="post" onSubmit={enviar} className="mt-5 grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
        <input type="hidden" name="p" value={producto} />
        <input type="hidden" name="ruta" value={ruta} />
        <input type="text" name="sitio" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

        <fieldset className="ca-sus-plan relative grid grid-cols-2 rounded-lg bg-zinc-100 p-1" data-plan={plan}>
          <legend className="sr-only">Plan</legend>
          <span aria-hidden className="ca-sus-plan-fondo absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-md bg-white shadow-[0_1px_2px_rgba(0,0,0,0.16)]" />
          {(["mensual", "anual"] as const).map((p) => (
            <label key={p} className="relative z-10 cursor-pointer rounded-md px-3 py-2 text-center has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-emerald-600">
              <input type="radio" name="plan" value={p} checked={plan === p} onChange={() => setPlan(p)} className="sr-only" />
              <span className={`block text-base font-bold tabular-nums ${plan === p ? "text-zinc-900" : "text-zinc-500"}`}>
                {pesos(p === "anual" ? anual : mensual)}
                <span className="text-xs font-medium">{p === "anual" ? "/año" : "/mes"}</span>
              </span>
              <span className={`block text-[11px] font-medium ${p === "anual" ? "text-emerald-700" : "text-zinc-500"}`}>
                {p === "anual" ? `ahorrás ${pesos(ahorro)}` : "mes a mes"}
              </span>
            </label>
          ))}
        </fieldset>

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
            {enviando ? "Te llevamos a MercadoPago…" : "Suscribirme"}
          </button>
        </div>
      </form>

      <p id={`${idEmail}-e`} role="alert" className="mt-2 text-sm text-red-600 empty:hidden">
        {error}
      </p>
      <p className="mt-3 text-xs text-zinc-500">Cobro con MercadoPago. Te das de baja con un toque desde cualquier mail.</p>
    </section>
  );
}
