"use client";

import { useState } from "react";
import type { Escala } from "@/lib/contadores/escalas";

const pesos = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 0 });

export function WidgetEscala({ nombre, cct, pagina, filas }: { nombre: string; cct: string; pagina: string; filas: Escala[] }) {
  const [i, setI] = useState(0);
  const e = filas[i];
  if (!e) return null;
  const sumas = e.sumas_no_remunerativas.reduce((s, x) => s + x.monto, 0);
  return (
    <div className="mx-auto max-w-md p-2">
      <div className="rounded-2xl bg-white p-5 text-zinc-900 shadow-[0_1px_2px_rgb(0_0_0/0.06),0_8px_24px_-12px_rgb(0_0_0/0.18)] ring-1 ring-zinc-900/[0.06]">
        <p className="text-[13px] font-medium text-zinc-500">
          {nombre} · {cct} · {e.mes_etiqueta}
        </p>
        <label className="mt-3 block">
          <span className="sr-only">Categoría</span>
          <select
            value={i}
            onChange={(ev) => setI(Number(ev.target.value))}
            className="min-h-11 w-full rounded-xl bg-stone-50 px-3 text-[15px] font-medium ring-1 ring-zinc-900/10 outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {filas.map((f, j) => (
              <option key={`${f.categoria.id}-${f.zona?.id ?? ""}`} value={j}>
                {f.categoria.nombre}
              </option>
            ))}
          </select>
        </label>
        <dl className="mt-4 space-y-2 text-[15px]">
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-600">{e.unidad === "hora" ? "Jornal por hora" : "Básico"}</dt>
            <dd className="font-semibold tabular-nums">${pesos(e.basico)}</dd>
          </div>
          {sumas > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-600">No remunerativo</dt>
              <dd className="font-semibold tabular-nums">${pesos(sumas)}</dd>
            </div>
          )}
        </dl>
        <p className="mt-4 text-[12px] leading-snug text-zinc-500">
          Fuente:{" "}
          <a href={e.fuentes[0].url} target="_blank" rel="noopener" className="underline underline-offset-2">
            {e.fuentes[0].nombre}
          </a>
          . Verificada el {e.verificado_el}.
        </p>
        <a
          href={`https://calcular.ar${pagina}?utm_source=widget&utm_medium=embed`}
          target="_blank"
          rel="noopener"
          className="mt-4 block text-right text-[12px] font-semibold text-emerald-700 hover:underline"
        >
          Escalas de CalculAR
        </a>
      </div>
    </div>
  );
}
