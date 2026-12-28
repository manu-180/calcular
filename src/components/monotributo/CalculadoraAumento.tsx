"use client";

import Link from "next/link";
import { useState } from "react";
import type { Categoria } from "@/data/monotributo";
import { formatARS } from "@/lib/formato";
import { cuotaMensual, type Actividad } from "@/lib/monotributo";

type Props = {
  antes: readonly Categoria[];
  despues: readonly Categoria[];
  /** "febrero" */
  mes: string;
  /** false mientras falte inflación por publicar: los importes se anuncian con «unos». */
  exacto: boolean;
  yaRige: boolean;
};

const ACTIVIDADES = [
  ["servicios", "Prestación de servicios"],
  ["venta", "Venta de productos"],
] as const;

export function CalculadoraAumento({ antes, despues, mes, exacto, yaRige }: Props) {
  const [letra, setLetra] = useState<string | null>(null);
  const [actividad, setActividad] = useState<Actividad>("servicios");
  const [dependencia, setDependencia] = useState(false);

  const i = antes.findIndex((c) => c.cat === letra);
  const cuotaAntes = i === -1 ? null : cuotaMensual(antes[i], actividad, dependencia);
  const cuotaDespues = i === -1 ? null : cuotaMensual(despues[i], actividad, dependencia);
  const unos = exacto ? "" : "unos ";

  return (
    <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="space-y-5">
        <fieldset>
          <legend className="text-sm font-semibold text-zinc-800">¿En qué categoría estás?</legend>
          <div className="mt-2 grid grid-cols-6 gap-2 sm:grid-cols-11">
            {antes.map((c) => (
              <button
                key={c.cat}
                type="button"
                onClick={() => setLetra(c.cat)}
                aria-pressed={letra === c.cat}
                aria-label={`Categoría ${c.cat}`}
                className={`min-h-11 rounded-lg border text-base font-semibold transition ${
                  letra === c.cat
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-zinc-300 bg-white text-zinc-700 hover:border-emerald-500 hover:text-emerald-700"
                }`}
              >
                {c.cat}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold text-zinc-800">¿Cuál es tu actividad?</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {ACTIVIDADES.map(([valor, etiqueta]) => (
              <button
                key={valor}
                type="button"
                onClick={() => setActividad(valor)}
                aria-pressed={actividad === valor}
                className={`min-h-11 rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
                  actividad === valor
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                    : "border-zinc-300 bg-white text-zinc-600 hover:border-zinc-400"
                }`}
              >
                {etiqueta}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-zinc-700">
          <input
            type="checkbox"
            checked={dependencia}
            onChange={(e) => setDependencia(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-emerald-600"
          />
          <span>
            Además trabajo en relación de dependencia
            <span className="block text-xs text-zinc-500">Con un empleo registrado pagás solo el impuesto integrado.</span>
          </span>
        </label>
      </div>

      {cuotaAntes && cuotaDespues && (
        <div className="mt-6 border-t border-zinc-100 pt-5" aria-live="polite">
          <p className="text-sm text-zinc-600">
            Categoría {letra}: desde {mes} {yaRige ? "pagás" : "vas a pagar"}
          </p>
          <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-zinc-900 sm:text-4xl">
            {unos}
            {formatARS(cuotaDespues.total, 0)}
            <span className="ml-1.5 text-base font-medium tracking-normal text-zinc-500">por mes</span>
          </p>
          <p className="mt-1.5 text-sm text-zinc-600">
            {yaRige ? "Antes pagabas" : "Hoy pagás"} {formatARS(cuotaAntes.total, 0)}: son{" "}
            <strong className="font-semibold text-zinc-800">
              {unos}
              {formatARS(cuotaDespues.total - cuotaAntes.total, 0)} más
            </strong>
            .
          </p>

          <dl className="mt-4 space-y-1.5 rounded-lg bg-zinc-50 p-4 text-sm">
            {(
              [
                ["Impuesto integrado", cuotaDespues.impuestoIntegrado],
                ["Aporte jubilatorio (SIPA)", cuotaDespues.sipa],
                ["Obra social", cuotaDespues.obraSocial],
              ] as const
            ).map(([etiqueta, monto]) => (
              <div key={etiqueta} className="flex justify-between gap-4">
                <dt className="text-zinc-600">{etiqueta}</dt>
                <dd className="font-medium tabular-nums text-zinc-900">{formatARS(monto, 0)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 border-t border-zinc-200 pt-1.5">
              <dt className="text-zinc-600">Tope para facturar en 12 meses</dt>
              <dd className="text-right font-medium tabular-nums text-zinc-900">
                {formatARS(despues[i].ingresosBrutosMax, 0)}
                <span className="block text-xs font-normal text-zinc-500">
                  {yaRige ? "antes" : "hoy"} {formatARS(antes[i].ingresosBrutosMax, 0)}
                </span>
              </dd>
            </div>
          </dl>

          <p className="mt-4 text-sm text-zinc-600">
            ¿Facturaste más o menos que antes?{" "}
            <Link href="/monotributo/recategorizacion" className="font-medium text-emerald-700 underline underline-offset-2">
              Mirá si te toca cambiar de categoría
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
