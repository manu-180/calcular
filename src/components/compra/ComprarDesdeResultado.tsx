"use client";

import Link from "next/link";
import { useComprar } from "@/components/compra/directa";

// Botón de la oferta que aparece debajo del resultado de una calculadora. Va derecho a MercadoPago
// con los números que la persona acaba de cargar (los guardó la calculadora con
// `recordarDatosCompra`), y la landing queda como enlace secundario para quien quiere ver el
// producto antes. Hasta el 2/12/2026 el botón decía «Ver mi informe» y llevaba a la landing: de 96
// personas que lo tocaron en 45 días pagó 1; los que dicen el precio y van directo a pagar vendieron
// 13 de 115 (docs/decisiones/comprar-desde-resultado.md).
export function ComprarDesdeResultado({
  producto,
  precio,
  rutaLanding,
  desde,
  etiqueta,
  verEtiqueta = "Ver cómo es",
  sinAclaracion = false,
}: {
  producto: string;
  precio: number;
  /** null = sin enlace a la landing: cuando la landing muestra otro caso que el de esta página. */
  rutaLanding: string | null;
  /** Página de la calculadora: viaja en la referencia de MercadoPago y en el enlace a la landing. */
  desde: string;
  etiqueta: string;
  verEtiqueta?: string;
  /** La oferta ya dice cómo se paga y cómo llega: no repetirlo. */
  sinAclaracion?: boolean;
}) {
  const { enviando, onClick } = useComprar(producto, precio);
  const precioTxt = `$${precio.toLocaleString("es-AR")}`;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-col gap-x-5 gap-y-2.5 sm:flex-row sm:items-center">
        <a
          href={`/planillas/comprar?p=${producto}`}
          rel="nofollow"
          data-evento="cta_compra"
          data-producto={producto}
          data-ubicacion="calculadora-resultado"
          aria-busy={enviando || undefined}
          onClick={onClick}
          className="group inline-flex min-h-12 items-center justify-between gap-3 rounded-full bg-emerald-600 py-1.5 pl-6 pr-1.5 text-[15px] font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.16)] transition-[background-color,transform,box-shadow] duration-300 ease-[var(--ease-snappy)] hover:bg-emerald-700 hover:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:scale-[0.98] aria-busy:cursor-wait aria-busy:bg-emerald-700"
        >
          <span>{enviando ? "Te llevamos a MercadoPago…" : `${etiqueta} · ${precioTxt}`}</span>
          <span
            aria-hidden
            className="grid size-9 place-items-center rounded-full bg-white/15 transition-transform duration-300 ease-[var(--ease-snappy)] group-hover:translate-x-0.5"
          >
            <svg viewBox="0 0 20 20" fill="none" className="size-4">
              <path d="M4.5 10h11m0 0-4-4m4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </a>
        {rutaLanding ? (
        <Link
          href={`${rutaLanding}?desde=${desde}`}
          data-evento="cta_compra"
          data-producto={producto}
          data-ubicacion="resultado-ver-landing"
          className="text-sm font-medium text-zinc-700 underline decoration-zinc-300 underline-offset-4 transition-colors hover:text-zinc-900 hover:decoration-zinc-500"
        >
          {verEtiqueta}
        </Link>
        ) : null}
      </div>
      {!sinAclaracion && (
        <p className="text-xs leading-relaxed text-zinc-500">
          Pago único con MercadoPago · lo abrís apenas se acredita y te llega por mail · devolución dentro de los 7 días
        </p>
      )}
    </div>
  );
}
