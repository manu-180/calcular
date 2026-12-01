"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { formatARS } from "@/lib/formato";
import { idVisitante, rastrear } from "@/lib/rastreo";
import {
  CONSENTIMIENTO_VERSION,
  PRODUCTO_PEDIDO,
  PROVINCIAS,
  TEXTO_CONSENTIMIENTO,
  TIPOS_CASO,
  provincia,
  type TipoCaso,
} from "@/lib/abogados/catalogo";

const CLAVE_PROVINCIA = "ca-abogados-provincia";

type Fase = "cerrada" | "abierta" | "enviando" | "enviado" | "guardado";

const PUNTOS = ["La primera revisión no tiene costo", "Te escriben por WhatsApp", "Vos decidís si seguís"];

function Flecha() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4">
      <path d="M4.5 10h11m0 0-4-4m4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Tilde({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden className={className}>
      <path d="m4.5 10.5 3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const campo =
  "mt-1.5 block w-full rounded-xl border-0 bg-zinc-50 px-3.5 py-2.5 text-[15px] text-zinc-900 ring-1 ring-inset ring-zinc-900/10 transition-shadow duration-200 placeholder:text-zinc-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600";
const etiqueta = "block text-[13px] font-medium text-zinc-700";

export function OfertaAbogado({
  monto,
  calculadora,
  tipo = "despido-sin-causa",
}: {
  monto?: number | null;
  calculadora: string;
  tipo?: TipoCaso;
}) {
  const id = useId();
  const [fase, setFase] = useState<Fase>("cerrada");
  const [nombre, setNombre] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [prov, setProv] = useState("");
  const [tipoCaso, setTipoCaso] = useState<string>(tipo);
  const [acepta, setAcepta] = useState(false);
  const [error, setError] = useState("");
  const primerCampo = useRef<HTMLInputElement>(null);
  const caja = useRef<HTMLElement>(null);
  const montoValido = typeof monto === "number" && Number.isFinite(monto) && monto > 0 ? monto : null;

  // El rastreo busca [data-oferta] al cargar la página y esta tarjeta aparece después de calcular:
  // la vista se mide acá, con la misma regla (un segundo a la vista).
  useEffect(() => {
    const el = caja.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(t);
      if (!e.isIntersecting) return;
      t = setTimeout(() => {
        rastrear("vista_oferta", { producto: PRODUCTO_PEDIDO, props: { ubicacion: calculadora.slice(0, 60) } });
        io.disconnect();
      }, 1000);
    }, { threshold: 0.3 });
    io.observe(el);
    return () => {
      clearTimeout(t);
      io.disconnect();
    };
  }, [calculadora]);

  useEffect(() => {
    try {
      const guardada = localStorage.getItem(CLAVE_PROVINCIA);
      if (guardada && provincia(guardada)) setProv(guardada);
    } catch {}
  }, []);

  useEffect(() => {
    if (fase === "abierta") primerCampo.current?.focus({ preventScroll: true });
    // La hoja del formulario se va y la tarjeta se achica: sin esto la confirmación queda arriba, fuera de la pantalla.
    if (fase === "enviado" || fase === "guardado") caja.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [fase]);

  function abrir() {
    setFase("abierta");
    rastrear("cta_compra", { producto: PRODUCTO_PEDIDO, props: { ubicacion: calculadora.slice(0, 60) } });
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!acepta) {
      setError("Para que un estudio te escriba necesitamos tu permiso: marcá la casilla de abajo.");
      return;
    }
    setFase("enviando");
    const honeypot = (e.currentTarget.elements.namedItem("sitio_web") as HTMLInputElement | null)?.value ?? "";
    try {
      const res = await fetch("/api/abogados/pedido", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre,
          whatsapp,
          provincia: prov,
          tipo_caso: tipoCaso,
          monto: montoValido,
          calculadora,
          consentimiento: CONSENTIMIENTO_VERSION,
          vid: idVisitante(),
          sitio_web: honeypot,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; estado?: string; error?: string };
      if (!res.ok || !j.ok) {
        setError(j.error ?? "No pudimos mandar tu pedido. Probá de nuevo en un minuto.");
        setFase("abierta");
        return;
      }
      try {
        localStorage.setItem(CLAVE_PROVINCIA, prov);
      } catch {}
      rastrear("checkout", { producto: PRODUCTO_PEDIDO, props: { resultado: j.estado === "enviado" ? "enviado" : "guardado" } });
      setFase(j.estado === "enviado" ? "enviado" : "guardado");
    } catch {
      setError("Se cortó la conexión. Revisá tu internet y probá de nuevo.");
      setFase("abierta");
    }
  }

  const nombreProv = provincia(prov)?.nombre ?? "tu provincia";
  const abierta = fase === "abierta" || fase === "enviando";
  const listo = fase === "enviado" || fase === "guardado";

  return (
    <section
      ref={caja}
      data-oferta={PRODUCTO_PEDIDO}
      aria-labelledby={`${id}-t`}
      className="mt-6 rounded-[1.75rem] bg-zinc-900/[0.035] p-1.5 ring-1 ring-zinc-900/5"
    >
      <div className="relative overflow-hidden rounded-[calc(1.75rem-0.375rem)] bg-zinc-950 text-white shadow-[var(--shadow-alzada)]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_100%_0%,rgba(16,185,129,0.16),transparent_55%)]"
        />
        <div className="relative p-5 sm:p-7">
          {listo ? (
            <div role="status" className="abogado-entra flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30">
                <Tilde className="size-5" />
              </span>
              <div>
                <h2 id={`${id}-t`} className="text-xl font-semibold tracking-tight">
                  {fase === "enviado" ? `Listo, ${nombre.split(" ")[0]}. Tu caso ya está en manos de un estudio.` : "Guardamos tu pedido"}
                </h2>
                <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-zinc-300">
                  {fase === "enviado"
                    ? `Un estudio laboralista de ${nombreProv} recibió tu cálculo y te va a escribir por WhatsApp. Mientras tanto, no firmes nada que te den sin leerlo con calma.`
                    : `Todavía no hay un estudio adherido en ${nombreProv}. Apenas se sume uno le llega tu caso y te escribe por WhatsApp. Si en 180 días no aparece ninguno, borramos tus datos.`}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-emerald-300">Revisión sin cargo</p>
                {montoValido && (
                  <span className="rounded-full bg-white/[0.07] px-2.5 py-0.5 text-xs font-medium tabular-nums text-zinc-300 ring-1 ring-inset ring-white/10">
                    Tu cálculo: {formatARS(montoValido, 0)}
                  </span>
                )}
              </div>
              <h2 id={`${id}-t`} className="mt-2 max-w-xl text-[1.375rem] font-semibold leading-snug tracking-tight text-balance sm:text-2xl">
                Que un abogado laboralista de tu provincia revise tu caso
              </h2>
              <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-zinc-300">
                Mira tu cuenta, te dice qué podés reclamar y cómo, antes de que firmes nada.
              </p>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-zinc-300">
                {PUNTOS.map((p) => (
                  <li key={p} className="flex items-center gap-1.5">
                    <Tilde className="size-4 text-emerald-400" />
                    {p}
                  </li>
                ))}
              </ul>
              {!abierta && (
                <button
                  type="button"
                  onClick={abrir}
                  className="group mt-5 inline-flex min-h-11 items-center gap-2.5 rounded-full bg-white py-1.5 pl-5 pr-1.5 text-sm font-semibold text-zinc-950 transition-[transform,background-color] duration-200 ease-[var(--ease-snappy)] hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 active:scale-[0.98]"
                >
                  Quiero que lo revisen
                  <span className="grid size-8 place-items-center rounded-full bg-zinc-950 text-white transition-transform duration-300 ease-[var(--ease-snappy)] group-hover:translate-x-0.5">
                    <Flecha />
                  </span>
                </button>
              )}
            </>
          )}
        </div>

        <div className={`abogado-hoja grid ${abierta ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`} aria-hidden={!abierta}>
          <div className="min-h-0 overflow-hidden">
            {abierta && (
              <form onSubmit={enviar} noValidate className="relative m-1.5 mt-0 rounded-[1.125rem] bg-white p-5 text-zinc-900 sm:p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="abogado-campo" style={{ "--i": 0 } as React.CSSProperties}>
                    <label htmlFor={`${id}-n`} className={etiqueta}>
                      Tu nombre
                    </label>
                    <input
                      ref={primerCampo}
                      id={`${id}-n`}
                      required
                      autoComplete="given-name"
                      maxLength={80}
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      className={campo}
                      placeholder="Cómo querés que te llamen"
                    />
                  </div>
                  <div className="abogado-campo" style={{ "--i": 1 } as React.CSSProperties}>
                    <label htmlFor={`${id}-w`} className={etiqueta}>
                      Tu WhatsApp
                    </label>
                    <input
                      id={`${id}-w`}
                      required
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      maxLength={20}
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      className={campo}
                      placeholder="11 2345 6789"
                    />
                  </div>
                  <div className="abogado-campo" style={{ "--i": 2 } as React.CSSProperties}>
                    <label htmlFor={`${id}-p`} className={etiqueta}>
                      Provincia donde trabajás
                    </label>
                    <select id={`${id}-p`} required value={prov} onChange={(e) => setProv(e.target.value)} className={campo}>
                      <option value="" disabled>
                        Elegí una
                      </option>
                      {PROVINCIAS.map((p) => (
                        <option key={p.slug} value={p.slug}>
                          {p.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="abogado-campo" style={{ "--i": 3 } as React.CSSProperties}>
                    <label htmlFor={`${id}-c`} className={etiqueta}>
                      Qué te pasó
                    </label>
                    <select id={`${id}-c`} value={tipoCaso} onChange={(e) => setTipoCaso(e.target.value)} className={campo}>
                      {TIPOS_CASO.map((t) => (
                        <option key={t.slug} value={t.slug}>
                          {t.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {montoValido && (
                  <p className="abogado-campo mt-4 flex items-baseline justify-between gap-3 rounded-xl bg-emerald-50/70 px-3.5 py-2.5 text-sm ring-1 ring-inset ring-emerald-900/10" style={{ "--i": 4 } as React.CSSProperties}>
                    <span className="text-emerald-900">El estudio ve el monto que calculaste</span>
                    <span className="font-semibold tabular-nums text-emerald-950">{formatARS(montoValido, 0)}</span>
                  </p>
                )}

                <label className="abogado-campo mt-4 flex cursor-pointer gap-3 text-[13px] leading-relaxed text-zinc-600" style={{ "--i": 5 } as React.CSSProperties}>
                  <input
                    type="checkbox"
                    checked={acepta}
                    onChange={(e) => setAcepta(e.target.checked)}
                    className="mt-0.5 size-4 shrink-0 rounded border-zinc-300 accent-emerald-600"
                  />
                  <span>
                    {TEXTO_CONSENTIMIENTO}{" "}
                    <Link href="/privacidad#abogados" className="font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-2">
                      Cómo cuidamos tus datos
                    </Link>
                  </span>
                </label>

                <input type="text" name="sitio_web" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px opacity-0" />

                {error && (
                  <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                    {error}
                  </p>
                )}

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-relaxed text-zinc-500 sm:max-w-sm">
                    calcular.ar no es un estudio jurídico ni da asesoramiento legal. El estudio es independiente y te atiende con su matrícula.
                  </p>
                  <button
                    type="submit"
                    disabled={fase === "enviando"}
                    className="group inline-flex min-h-11 shrink-0 items-center justify-center gap-2.5 rounded-full bg-emerald-600 py-1.5 pl-5 pr-1.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.16)] transition-[background-color,transform] duration-200 ease-[var(--ease-snappy)] hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 active:scale-[0.98] disabled:cursor-wait disabled:opacity-80"
                  >
                    {fase === "enviando" ? "Mandando tu pedido" : "Pedir la revisión"}
                    <span className="grid size-8 place-items-center rounded-full bg-white/15">
                      {fase === "enviando" ? <span className="abogado-giro size-3.5 rounded-full border-2 border-white/40 border-t-white" /> : <Flecha />}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
