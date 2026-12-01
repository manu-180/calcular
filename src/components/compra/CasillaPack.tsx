"use client";

import { useId } from "react";
import { packDe } from "@/lib/pack-catalogo";
import { rastrear } from "@/lib/rastreo";
import { formatARS } from "@/lib/formato";
import { elegirPack, usePackElegido } from "@/components/compra/pack-elegido";

// Los estilos van por `:checked` y el input lleva `name="pack"`: en /planillas/comprar sin JS la
// casilla se ve y viaja igual en el formulario.
// Order bump del checkout: una casilla pegada al botón de compra, nunca un paso aparte. El 3/11/2026
// sacar el diálogo previo a MercadoPago fue porque perdía a la mitad de los que ya habían decidido
// (docs/decisiones/compra-directa.md). Arranca desmarcada: el que la marca, la eligió.
// `data-oferta` hace que rastreo.ts cuente la vista (vista_oferta · bump-checkout); el toque se
// cuenta sólo al marcarla (cta_compra · bump-checkout).

export function CasillaPack({ slug, ubicacion, className = "" }: { slug: string; ubicacion: string; className?: string }) {
  const pack = packDe(slug);
  const marcado = usePackElegido(slug);
  const id = useId();
  if (!pack) return null;

  return (
    <label
      htmlFor={id}
      data-oferta="bump-checkout"
      className={`group relative flex cursor-pointer items-start gap-3 rounded-xl bg-white p-3 pr-3.5 text-left ring-1 ring-zinc-900/10 transition-[background-color,box-shadow] duration-200 ease-[var(--ease-snappy)] hover:ring-emerald-600/40 has-checked:ring-2 has-checked:ring-emerald-600 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-600 ${className}`}
    >
      <input
        id={id}
        type="checkbox"
        name="pack"
        value="1"
        className="peer sr-only"
        checked={marcado}
        onChange={(e) => {
          elegirPack(slug, e.target.checked);
          if (e.target.checked) rastrear("cta_compra", { producto: "bump-checkout", valor: pack.precio, props: { ubicacion, planilla: slug } });
        }}
      />
      <span
        aria-hidden
        className="mt-0.5 grid size-[22px] shrink-0 place-items-center rounded-md bg-white ring-1 ring-zinc-900/25 transition-[background-color,box-shadow,transform] duration-200 ease-[var(--ease-snappy)] group-hover:ring-emerald-600/60 group-active:scale-90 peer-checked:bg-emerald-600 peer-checked:ring-emerald-600"
      >
        <svg viewBox="0 0 20 20" fill="none" className="size-3.5 text-white">
          <path
            d="M4.5 10.5l3.5 3.5 7.5-8"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            className="[stroke-dashoffset:1] transition-[stroke-dashoffset] duration-300 ease-out group-has-checked:[stroke-dashoffset:0] motion-reduce:transition-none"
            style={{ strokeDasharray: 1 }}
          />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-[15px] font-semibold leading-snug text-zinc-900">Sumá aguinaldo, liquidación final y recibo para firmar</span>
          <span className="shrink-0 text-[15px] font-bold tabular-nums text-emerald-700">+${pack.precio.toLocaleString("es-AR")}</span>
        </span>
        <span className="mt-0.5 block text-[13px] leading-snug text-zinc-600">
          Del mismo convenio, con los datos cargados una sola vez.
        </span>
      </span>
    </label>
  );
}

/** Lo que dice el botón de compra cuando el pack está marcado. */
export function useTotalConPack(slug: string, precio: number): { conPack: boolean; total: number } {
  const marcado = usePackElegido(slug);
  const pack = packDe(slug);
  const conPack = marcado && !!pack;
  return { conPack, total: precio + (conPack ? pack!.precio : 0) };
}

/** El precio grande de la tarjeta de compra: acompaña el total del botón cuando el pack está marcado. */
export function PrecioConPack({ slug, precio, className = "" }: { slug: string; precio: number; className?: string }) {
  const { total } = useTotalConPack(slug, precio);
  return <span className={`tabular-nums ${className}`}>{formatARS(total, 0)}</span>;
}
