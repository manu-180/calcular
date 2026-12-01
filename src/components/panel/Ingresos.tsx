"use client";

import type { FuenteIngreso, IngresosMes } from "@/lib/panel/ingresos";
import { importe, numero } from "@/lib/panel/formato";
import { Bandeja, Chip, Seccion, TARJETA } from "./ui";

// Paleta categórica validada para fondo claro (skill dataviz), en el orden del catálogo: el color sigue
// a la fuente, igual que en el Centro de Comando.
const COLOR: Record<string, string> = {
  planilla: "#2a78d6",
  "suscripcion-planilla": "#eb6834",
  "liquidador-casas": "#1baf7a",
  "bump-checkout": "#eda100",
  "lead-abogado": "#e87ba4",
  "licencia-contadores": "#008300",
  "afiliado-wise": "#6250d6",
  "afiliado-deel": "#e34948",
  "afiliado-mercadopago": "#0091b8",
  "afiliado-cocos": "#9a6a00",
  adsense: "#71717a",
};
const color = (slug: string) => COLOR[slug] ?? "#a1a1aa";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const pesos = (n: number) => importe(n, "ARS");

function porcentaje(x: number): string {
  const p = x * 100;
  return p > 0 && p < 1 ? "menos del 1%" : `${Math.round(p)}%`;
}

export function Ingresos({ ingresos }: { ingresos: IngresosMes }) {
  const [anio, m] = ingresos.mes.split("-").map(Number);
  const mes = MESES[m - 1] ?? ingresos.mes;
  const mesAnt = MESES[(m + 10) % 12];
  const diaAnt = Number(new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "numeric" }).format(new Date(ingresos.corteAnterior)));
  const activas = ingresos.fuentes.filter((f) => f.estado === "activa").sort((a, b) => b.ars - a.ars || b.arsMesAnterior - a.arsMesAnterior);
  const apagadas = ingresos.fuentes.filter((f) => f.estado !== "activa").sort((a, b) => Number(b.estado === "espera_alta") - Number(a.estado === "espera_alta"));
  const total = activas.reduce((s, f) => s + f.ars, 0);
  const antes = ingresos.fuentes.reduce((s, f) => s + f.arsAnterior, 0);
  const usd = ingresos.fuentes.reduce((s, f) => s + f.usd, 0);
  const mrr = ingresos.fuentes.reduce((s, f) => s + (f.recurrente?.mrrArs ?? 0), 0);
  const subs = ingresos.fuentes.reduce((s, f) => s + (f.recurrente?.activos ?? 0), 0);
  const v = antes > 0 ? (total - antes) / antes : null;

  return (
    <Seccion id="ingresos" titulo="De dónde llega la plata" bajada={`En lo que va de ${mes} ${anio}, por fuente.`}>
      <Bandeja>
        <div className="grid items-start gap-1.5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className={`${TARJETA} p-5 sm:p-6`}>
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div>
                <p className="text-[2.5rem] font-semibold leading-none tracking-[-0.03em] text-zinc-900 tabular-nums">{pesos(total)}</p>
                {usd ? <p className="mt-1 text-sm tabular-nums text-zinc-600">y {importe(usd, "USD")} aparte</p> : null}
                <p className="mt-2 text-sm text-zinc-600">
                  {v === null ? (
                    `Al ${diaAnt} de ${mesAnt} no había entrado nada.`
                  ) : (
                    <>
                      <span className={`font-medium ${v > 0.005 ? "text-emerald-700" : v < -0.005 ? "text-rose-700" : "text-zinc-800"}`}>
                        {v > 0.005 ? `▲ ${porcentaje(v)}` : v < -0.005 ? `▼ ${porcentaje(-v)}` : "Igual"}
                      </span>{" "}
                      que al {diaAnt} de {mesAnt} ({pesos(antes)})
                    </>
                  )}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs text-zinc-500">Fijo por mes</p>
                <p className="text-lg font-semibold tabular-nums text-zinc-900">{pesos(mrr)}</p>
                <p className="text-xs tabular-nums text-zinc-500">{subs === 1 ? "1 suscripción" : `${numero(subs)} suscripciones`}</p>
              </div>
            </div>
            <div className="mt-5 flex h-2.5 gap-[2px] overflow-hidden rounded-full bg-zinc-100" aria-hidden>
              {activas
                .filter((f) => f.ars > 0)
                .map((f) => (
                  <div key={f.slug} className="panel-barra h-full" style={{ flexGrow: f.ars, backgroundColor: color(f.slug) }} />
                ))}
            </div>
            <ul className="mt-4 divide-y divide-zinc-100">
              {activas.map((f) => (
                <Fila key={f.slug} f={f} total={total} mesAnt={mesAnt} />
              ))}
            </ul>
          </div>
          <div className={`${TARJETA} p-5 sm:p-6`}>
            <h3 className="text-[15px] font-semibold text-zinc-900">Apagadas</h3>
            {apagadas.length ? (
              <ul className="mt-3 space-y-3">
                {apagadas.map((f) => (
                  <li key={f.slug} className="flex items-start gap-3">
                    <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-[3px] border-2" style={{ borderColor: color(f.slug) }} />
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-zinc-900">
                        {f.nombre}
                        {f.estado === "espera_alta" ? <Chip tono="ambar">Espera a Manuel</Chip> : <Chip tono="cielo">En construcción</Chip>}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-600">{f.estado === "espera_alta" && f.falta ? `Falta: ${f.falta.replace(/^./, (c) => c.toLowerCase())}` : f.detalle}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-zinc-600">Todas las fuentes están cobrando.</p>
            )}
          </div>
        </div>
      </Bandeja>
    </Seccion>
  );
}

function Fila({ f, total, mesAnt }: { f: FuenteIngreso; total: number; mesAnt: string }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 py-3 first:pt-0 last:pb-0">
      <span aria-hidden className="mt-1.5 size-2.5 rounded-[3px]" style={{ backgroundColor: color(f.slug) }} />
      <div className="min-w-0">
        <p className="text-sm font-medium text-zinc-900">{f.nombre}</p>
        {f.conEmbudo ? (
          <p className="mt-0.5 text-xs tabular-nums text-zinc-600">
            {numero(f.vio)} vieron · {numero(f.toco)} tocaron · {numero(f.ventas)} pagaron
          </p>
        ) : null}
      </div>
      <div className="text-right">
        <p className="text-sm font-semibold tabular-nums text-zinc-900">{pesos(f.ars)}</p>
        <p className="mt-0.5 text-xs tabular-nums text-zinc-500">
          {total > 0 && f.ars > 0 ? `${porcentaje(f.ars / total)} del total` : `${pesos(f.arsMesAnterior)} en ${mesAnt}`}
        </p>
      </div>
    </li>
  );
}
