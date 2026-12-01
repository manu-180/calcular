"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { LIQUIDADOR } from "@/data/liquidador-casas";
import { rastrear } from "@/lib/rastreo";

export type PrefillLiquidador = { categoria?: string; modalidad?: string; horas?: number; zona?: boolean };

/**
 * La puerta al liquidador desde las calculadoras de casas particulares, justo debajo del resultado. Lleva el
 * caso que la persona ya cargó para que el recibo de la landing salga con esos datos.
 */
export function LiquidadorCTA({ desde, prefill }: { desde: string; prefill?: PrefillLiquidador }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          rastrear("vista_oferta", { producto: LIQUIDADOR.slug, props: { desde } });
          io.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [desde]);

  const q = new URLSearchParams({ desde });
  if (prefill?.categoria) q.set("categoria", prefill.categoria);
  if (prefill?.modalidad) q.set("modalidad", prefill.modalidad);
  if (prefill?.horas) q.set("horas", String(prefill.horas));
  if (prefill?.zona) q.set("zona", "si");

  return (
    <section
      ref={ref}
      data-oferta={LIQUIDADOR.slug}
      className="relative overflow-hidden rounded-2xl bg-zinc-900 p-5 text-white sm:p-6"
    >
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-emerald-500/20 blur-3xl" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold">Que el recibo te llegue solo todos los meses</p>
          <p className="mt-1 text-sm leading-relaxed text-zinc-300">
            PDF para firmar, aguinaldo y vacaciones, y el aviso antes del vencimiento de ARCA. El primero es gratis.
          </p>
        </div>
        <Link
          href={`${LIQUIDADOR.ruta}?${q.toString()}`}
          data-evento="cta_compra"
          data-producto={LIQUIDADOR.slug}
          data-ubicacion={desde}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-white px-5 text-sm font-semibold text-zinc-900 transition-[transform,background-color] duration-200 ease-[var(--ease-fluid)] hover:-translate-y-px hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30 active:translate-y-0"
        >
          Ver su recibo →
        </Link>
      </div>
    </section>
  );
}
