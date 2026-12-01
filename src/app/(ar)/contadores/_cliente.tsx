"use client";

import { useEffect, useState, type ReactNode } from "react";
import { rastrear } from "@/lib/rastreo";

const PRODUCTO = "licencia-contadores";

export function VistaOferta() {
  useEffect(() => {
    rastrear("vista_oferta", { producto: PRODUCTO });
  }, []);
  return null;
}

export function BotonPlan({ plan, destacado, children }: { plan: string; destacado?: boolean; children: ReactNode }) {
  const [yendo, setYendo] = useState(false);
  return (
    <form
      action="/api/contadores/suscribir"
      method="post"
      onSubmit={() => {
        setYendo(true);
        rastrear("cta_compra", { producto: PRODUCTO, props: { plan } });
      }}
    >
      <input type="hidden" name="plan" value={plan} />
      <button
        type="submit"
        disabled={yendo}
        className={`group relative inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-[15px] font-semibold outline-none transition-[background-color,transform,box-shadow] duration-200 ease-[var(--ease-snappy)] focus-visible:shadow-[var(--ca-ring)] active:scale-[0.98] disabled:cursor-wait ${
          destacado ? "bg-zinc-900 text-white hover:bg-zinc-800" : "bg-white text-zinc-900 ring-1 ring-zinc-900/10 hover:bg-zinc-50"
        }`}
      >
        {yendo ? "Te llevamos a MercadoPago…" : children}
        {!yendo && (
          <span aria-hidden className="transition-transform duration-200 ease-[var(--ease-snappy)] group-hover:translate-x-0.5">
            →
          </span>
        )}
      </button>
    </form>
  );
}
