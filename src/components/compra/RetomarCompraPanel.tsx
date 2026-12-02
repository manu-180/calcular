"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { rastrear } from "@/lib/rastreo";
import { comprar } from "@/components/compra/directa";
import { PRODUCTOS_RETORNO, abrirPendiente, type MotivoFreno } from "@/lib/retorno-pago";

const MOTIVOS: readonly (readonly [MotivoFreno, string])[] = [
  ["precio", "El precio"],
  ["que-trae", "No sé bien qué trae"],
  ["confianza", "No me dio confianza"],
  ["medio-de-pago", "Quería pagar de otra forma"],
  ["despues", "Lo hago después"],
  ["mirando", "Solo estaba mirando"],
];

const BOTON =
  "inline-flex min-h-12 w-full items-center justify-center rounded-full bg-emerald-600 px-5 text-[15px] font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.16)] transition-[background-color,transform] duration-200 ease-[var(--ease-snappy)] hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:scale-[0.98] aria-busy:cursor-wait";

export function RetomarCompraPanel({ crudo, onCerrar }: { crudo: string; onCerrar: () => void }) {
  const pendiente = useMemo(() => abrirPendiente(crudo), [crudo]);
  const [paso, setPaso] = useState<"oferta" | "motivos" | MotivoFreno>("oferta");
  const [enviando, setEnviando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const slug = pendiente?.slug ?? "";

  useEffect(() => {
    if (slug) rastrear("retorno_pago", { producto: slug, props: { paso: "visto" } });
  }, [slug]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onCerrar]);

  useEffect(() => {
    if (paso !== "precio" && paso !== "mirando" && paso !== "medio-de-pago") return;
    const t = setTimeout(onCerrar, 3500);
    return () => clearTimeout(t);
  }, [paso, onCerrar]);

  if (!pendiente) return null;
  const [nombre, landing] = PRODUCTOS_RETORNO[slug];
  const precio = pendiente.precio ? ` · $${pendiente.precio.toLocaleString("es-AR")}` : "";

  const terminar = () => {
    if (enviando) return;
    rastrear("retorno_pago", { producto: slug, props: { paso: "retomar" } });
    if (comprar(slug, pendiente.precio ?? undefined)) setEnviando(true);
  };

  const cerrar = () => {
    rastrear("retorno_pago", { producto: slug, props: { paso: "cerrar" } });
    onCerrar();
  };

  const elegir = (motivo: MotivoFreno) => {
    rastrear("retorno_pago", { producto: slug, props: { paso: "motivo", motivo } });
    setPaso(motivo);
  };

  const mandarLink = async () => {
    const url = `${location.origin}${landing}?desde=retorno`;
    try {
      if (navigator.share) await navigator.share({ title: nombre, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopiado(true);
      }
    } catch {
      // canceló el menú de compartir
    }
  };

  const botonTerminar = (
    <button type="button" onClick={terminar} aria-busy={enviando || undefined} className={BOTON}>
      {enviando ? "Te llevamos a MercadoPago…" : `Terminar la compra${precio}`}
    </button>
  );

  return (
    <section
      aria-label="Tu compra quedó sin pagar"
      className="ca-retomar fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[45] mx-auto max-w-sm rounded-[1.75rem] bg-zinc-900/[0.05] p-1.5 ring-1 ring-zinc-900/[0.08] backdrop-blur-sm sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[23rem]"
    >
      <div className="relative rounded-[calc(1.75rem-0.375rem)] bg-white p-5 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.35)]">
        <button
          type="button"
          onClick={cerrar}
          aria-label="Cerrar"
          className="absolute right-2.5 top-2.5 z-10 grid size-11 place-items-center rounded-full text-zinc-400 transition-colors duration-200 hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 focus-visible:outline-emerald-700"
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4">
            <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        </button>

        {paso === "oferta" && (
          <div key="oferta" className="ca-retomar-paso">
            <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.09em] text-emerald-800">
              <span aria-hidden className="ca-retomar-punto size-1.5 rounded-full bg-emerald-500" />
              Quedó sin pagar
            </p>
            <h2 className="mt-2 pr-9 text-lg font-bold leading-snug tracking-tight text-zinc-900">{nombre}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
              Tarjeta, débito, MercadoPago o efectivo. Si no te sirve, te devolvemos la plata dentro de
              los 7 días.
            </p>
            <div className="mt-4">{botonTerminar}</div>
            <button
              type="button"
              onClick={() => setPaso("motivos")}
              className="mt-1 min-h-11 w-full rounded-full text-sm font-medium text-zinc-500 transition-colors duration-200 hover:text-zinc-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
            >
              No voy a comprar
            </button>
          </div>
        )}

        {paso === "motivos" && (
          <div key="motivos" className="ca-retomar-paso">
            <h2 className="pr-9 text-lg font-bold leading-snug tracking-tight text-zinc-900">¿Qué te frenó?</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {MOTIVOS.map(([id, texto]) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => elegir(id)}
                    className="min-h-11 rounded-full bg-zinc-50 px-4 text-sm font-medium text-zinc-800 ring-1 ring-zinc-200 transition-[background-color,box-shadow,transform] duration-200 ease-[var(--ease-snappy)] hover:bg-emerald-50 hover:ring-emerald-200 focus-visible:outline-2 focus-visible:outline-emerald-700 active:scale-[0.97]"
                  >
                    {texto}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {paso === "que-trae" && (
          <div key="que-trae" className="ca-retomar-paso" role="status">
            <h2 className="pr-9 text-lg font-bold leading-snug tracking-tight text-zinc-900">Mirá todo lo que trae</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">Parte por parte, con un ejemplo cargado.</p>
            <Link href={`${landing}?desde=retorno`} onClick={onCerrar} className={`${BOTON} mt-4`}>
              Verlo ahora
            </Link>
          </div>
        )}

        {paso === "confianza" && (
          <div key="confianza" className="ca-retomar-paso" role="status">
            <h2 className="pr-9 text-lg font-bold leading-snug tracking-tight text-zinc-900">Cobra MercadoPago, no nosotros</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
              Nunca vemos tu tarjeta. Y si no te sirve, la devolución la pedís dentro de los 7 días.
            </p>
            <div className="mt-4">{botonTerminar}</div>
          </div>
        )}

        {paso === "despues" && (
          <div key="despues" className="ca-retomar-paso" role="status">
            <h2 className="pr-9 text-lg font-bold leading-snug tracking-tight text-zinc-900">Llevate el link</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">Así comprás cuando quieras, desde el celular o la compu.</p>
            <button type="button" onClick={mandarLink} className={`${BOTON} mt-4`}>
              {copiado ? "Link copiado" : "Mandarme el link"}
            </button>
          </div>
        )}

        {(paso === "precio" || paso === "mirando" || paso === "medio-de-pago") && (
          <div key="gracias" className="ca-retomar-paso" role="status">
            <h2 className="pr-9 text-lg font-bold leading-snug tracking-tight text-zinc-900">Gracias por decirnos</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">Lo usamos para mejorar.</p>
          </div>
        )}
      </div>
    </section>
  );
}
