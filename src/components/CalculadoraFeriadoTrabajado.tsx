"use client";

import Link from "next/link";
import { useState } from "react";
import { ErrorCalculo } from "@/components/ErrorCalculo";
import { calcularFeriado, DIVISOR_FERIADO, type FormaDePago } from "@/lib/feriado-trabajado";
import { errorCantidad, errorMonto, formatARS, parseDecimal, parseMonto, primerError } from "@/lib/formato";

const FORMAS: { id: FormaDePago; boton: string; campo: string; ayuda: string; ejemplo: string }[] = [
  { id: "mes", boton: "Por mes", campo: "Tu sueldo bruto", ayuda: "El de tu recibo, antes de los descuentos.", ejemplo: "1200000" },
  { id: "dia", boton: "Por día", campo: "Lo que cobrás por día", ayuda: "El jornal bruto de un día común.", ejemplo: "50000" },
  { id: "hora", boton: "Por hora", campo: "Lo que cobrás por hora", ayuda: "El valor bruto de una hora común.", ejemplo: "6000" },
];

const claseInput =
  "mt-2 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200";

const falta = (escrito: number, pedido: string) => (escrito > 0 ? null : pedido);

export function CalculadoraFeriadoTrabajado() {
  const [forma, setForma] = useState<FormaDePago>("mes");
  const [montos, setMontos] = useState(() => Object.fromEntries(FORMAS.map((f) => [f.id, f.ejemplo])) as Record<FormaDePago, string>);
  const [feriados, setFeriados] = useState("1");
  const [horas, setHoras] = useState("8");

  const elegida = FORMAS.find((f) => f.id === forma)!;
  const monto = parseMonto(montos[forma]);
  const cantidad = parseDecimal(feriados);
  const horasDelDia = parseDecimal(horas);
  const error = primerError({
    [elegida.campo]: errorMonto(montos[forma]) ?? falta(monto, "escribí cuánto es"),
    "Feriados trabajados": errorCantidad(feriados, 31) ?? falta(cantidad, "escribí cuántos fueron"),
    ...(forma === "hora" ? { "Horas de ese día": errorCantidad(horas, 24) ?? falta(horasDelDia, "escribí cuántas trabajaste") } : {}),
  });
  const r = calcularFeriado({ forma, monto, feriados: cantidad, horasPorDia: horasDelDia });
  const uno = cantidad === 1;
  const losTrabajados = uno ? "el feriado" : `los ${cantidad.toLocaleString("es-AR")} feriados`;

  return (
    <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="space-y-5">
        <fieldset>
          <legend className="text-sm font-semibold text-zinc-800">¿Cómo cobrás?</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {FORMAS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setForma(f.id)}
                aria-pressed={forma === f.id}
                className={`min-h-11 rounded-lg border px-2 py-2.5 text-sm font-medium transition ${
                  forma === f.id
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                    : "border-zinc-300 bg-white text-zinc-600 hover:border-zinc-400"
                }`}
              >
                {f.boton}
              </button>
            ))}
          </div>
        </fieldset>

        <div className={`grid gap-5 ${forma === "hora" ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
          <div>
            <label htmlFor="monto" className="block text-sm font-semibold text-zinc-800">
              {elegida.campo}
            </label>
            <input
              id="monto"
              inputMode="decimal"
              value={montos[forma]}
              onChange={(e) => setMontos({ ...montos, [forma]: e.target.value })}
              aria-describedby="monto-ayuda"
              className={claseInput}
            />
            <p id="monto-ayuda" className="mt-1 text-xs text-zinc-500">
              {elegida.ayuda}
            </p>
          </div>
          {forma === "hora" && (
            <div>
              <label htmlFor="horas" className="block text-sm font-semibold text-zinc-800">
                Horas de ese día
              </label>
              <input
                id="horas"
                inputMode="decimal"
                value={horas}
                onChange={(e) => setHoras(e.target.value)}
                className={claseInput}
              />
            </div>
          )}
          <div>
            <label htmlFor="feriados" className="block text-sm font-semibold text-zinc-800">
              Feriados trabajados
            </label>
            <input
              id="feriados"
              inputMode="numeric"
              value={feriados}
              onChange={(e) => setFeriados(e.target.value)}
              className={claseInput}
            />
          </div>
        </div>
      </div>

      {error ? (
        <ErrorCalculo mensaje={error} />
      ) : (
        <div className="mt-6 border-t border-zinc-100 pt-5" aria-live="polite">
          <p className="text-sm text-zinc-600">
            {forma === "mes" ? `Por trabajar ${losTrabajados}, a tu sueldo le suman` : `Por trabajar ${losTrabajados} te pagan`}
          </p>
          <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-zinc-900 sm:text-4xl">
            {formatARS(r.aCobrar, 0)}
            <span className="ml-1.5 text-base font-medium tracking-normal text-zinc-500">brutos</span>
          </p>
          <p className="mt-1.5 text-sm text-zinc-600">
            En mano son unos <strong className="font-semibold text-zinc-800">{formatARS(r.enMano, 0)}</strong>, con los
            aportes del 17 % ya descontados.
          </p>

          <dl className="mt-4 space-y-1.5 rounded-lg bg-zinc-50 p-4 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-600">
                {forma === "mes"
                  ? `Un día (tu sueldo dividido ${DIVISOR_FERIADO})`
                  : forma === "dia"
                    ? "Un día común"
                    : "Un día común (hora por cantidad de horas)"}
              </dt>
              <dd className="font-medium tabular-nums text-zinc-900">{formatARS(r.valorDia, 0)}</dd>
            </div>
            {forma === "mes" ? (
              <div className="flex justify-between gap-4 border-t border-zinc-200 pt-1.5">
                <dt className="text-zinc-600">Tu sueldo bruto del mes, con {losTrabajados}</dt>
                <dd className="font-medium tabular-nums text-zinc-900">{formatARS(monto + r.aCobrar, 0)}</dd>
              </div>
            ) : (
              <div className="flex justify-between gap-4 border-t border-zinc-200 pt-1.5">
                <dt className="text-zinc-600">Si no {uno ? "lo" : "los"} trabajás</dt>
                <dd className="font-medium tabular-nums text-zinc-900">{formatARS(r.sinTrabajar, 0)}</dd>
              </div>
            )}
          </dl>

          <p className="mt-4 text-sm text-zinc-600">
            {forma === "mes"
              ? `Si no ${uno ? "lo" : "los"} trabajás, cobrás el sueldo completo, sin descuento.`
              : "Sin trabajar también se cobra, si venías trabajando los días anteriores (abajo están las condiciones)."}{" "}
            ¿Hiciste horas de más ese día?{" "}
            <Link href="/horas-extras" className="font-medium text-emerald-700 underline underline-offset-2">
              Van al 100 %
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
