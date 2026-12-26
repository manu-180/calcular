"use client";

import type { ReactNode } from "react";

export type OpcionRadio<T extends string> = {
  valor: T;
  etiqueta: string;
  /** Segunda línea, por ejemplo el importe que corresponde a esa opción. */
  detalle?: ReactNode;
  deshabilitada?: boolean;
};

// Radios de verdad con forma de botones, no <button>: se recorren con las flechas del teclado, viajan en el
// link que se comparte (src/lib/formulario.ts) y cuentan como uso en la medición (src/lib/rastreo.ts).
export function OpcionesRadio<T extends string>({
  nombre,
  titulo,
  ayuda,
  valor,
  opciones,
  alCambiar,
  columnas = "grid-cols-2",
}: {
  nombre: string;
  titulo: string;
  ayuda?: ReactNode;
  valor: T;
  opciones: readonly OpcionRadio<T>[];
  alCambiar: (valor: T) => void;
  columnas?: string;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold text-zinc-800">{titulo}</legend>
      {ayuda ? <p className="mt-0.5 text-xs text-zinc-500">{ayuda}</p> : null}
      <div className={`mt-2 grid gap-2 ${columnas}`}>
        {opciones.map((o) => (
          <label
            key={o.valor}
            className={`relative flex min-h-11 rounded-lg border px-3 py-2 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-300 ${
              valor === o.valor
                ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                : "border-zinc-300 bg-white text-zinc-600 hover:border-zinc-400"
            } ${o.deshabilitada ? "cursor-not-allowed opacity-40" : "cursor-pointer"} ${
              o.detalle
                ? "items-center justify-between gap-3 sm:flex-col sm:items-start sm:justify-center sm:gap-0.5"
                : "items-center justify-center text-center"
            }`}
          >
            <input
              type="radio"
              name={nombre}
              value={o.valor}
              checked={valor === o.valor}
              disabled={o.deshabilitada}
              onChange={() => alCambiar(o.valor)}
              className="sr-only"
            />
            <span className="font-medium leading-snug">{o.etiqueta}</span>
            {o.detalle ? (
              <span className={`shrink-0 tabular-nums ${valor === o.valor ? "text-emerald-800" : "text-zinc-500"}`}>{o.detalle}</span>
            ) : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
