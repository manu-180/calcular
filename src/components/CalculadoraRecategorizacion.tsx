"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { OfertaMonotributo } from "@/components/oferta/OfertaMonotributo";
import { CATEGORIAS, VIGENCIA } from "@/data/monotributo";
import { formatARS, parseMonto } from "@/lib/formato";
import type { Actividad } from "@/lib/monotributo";
import { compararTramite, type DatosDelTramite, type ResultadoTramite } from "@/lib/monotributo-tramite";
import type { DatosOferta } from "@/lib/oferta";
import { olvidarDatosCompra, recordarDatosCompra } from "@/lib/prefill/cliente";
import { prefill } from "@/lib/prefill/monotributo";

type Comparado = Extract<ResultadoTramite, { tipo: "ok" }>;

function titulo(r: Comparado): string {
  const cambio = `de la categoría ${r.hoy.cat} a la ${r.nueva.cat}`;
  if (r.movimiento === "baja") return `Podés bajar ${cambio}`;
  if (r.movimiento === "sube") return `${r.otraPosible ? "Por ahora te" : "Te"} toca subir ${cambio}`;
  return r.otraPosible
    ? `Por ahora seguís en la categoría ${r.hoy.cat}`
    : `Seguís en la categoría ${r.hoy.cat}: no tenés que hacer nada`;
}

function explicacion(r: Comparado, t: DatosDelTramite): string {
  const rige = t.estado === "vigente";
  const unos = t.estado === "estimado" ? "unos " : "";
  const tope = `${unos}${formatARS(r.topeDeLaMisma, 0)}`;
  const cambianLosTopes = r.conTopesDeHoy !== r.nueva.cat;
  if (r.movimiento === "baja") {
    const menos = formatARS(r.cuotaSiNoCambia.total - r.cuotaNueva.total, 0);
    return `${rige ? "Lo" : `Con los topes de ${t.mes}, lo`} que facturaste entra en la ${r.nueva.cat}. Si hacés el trámite ${t.textoCierre}, pagás ${unos}${menos} menos por mes que si te quedás en la ${r.hoy.cat}.`;
  }
  if (r.movimiento === "sube") {
    const comparacion = cambianLosTopes
      ? ` Con los topes de hoy te tocaría la ${r.conTopesDeHoy}; con los de ${t.mes}, la ${r.nueva.cat}.`
      : "";
    return `Facturaste más que el tope de la ${r.hoy.cat}${rige ? "" : ` desde ${t.mes}`} (${tope}). Hacé el trámite ${t.textoCierre} para que ARCA no te recategorice de oficio, con retroactivo.${comparacion}`;
  }
  const porQue = cambianLosTopes
    ? `Con el tope de hoy te tocaría la ${r.conTopesDeHoy}, pero ARCA compara con los topes de ${t.mes}: el de la ${r.hoy.cat} pasa a ${tope}.`
    : "Lo que facturaste entra en tu categoría.";
  return `${porQue} Si tampoco cambiaron la superficie, la energía o los alquileres, no hace falta ningún trámite.`;
}

function origen(t: DatosDelTramite): string {
  switch (t.estado) {
    case "vigente":
      return `Con la tabla de ARCA vigente desde el ${VIGENCIA.desde}.`;
    case "oficial":
      return `Con la tabla que ARCA ya publicó y que rige desde ${t.mes}.`;
    case "calculado":
      return `Los valores de ${t.mes} son los de hoy más la inflación del semestre, como manda la ley. ARCA publica la tabla oficial a mediados de ${t.mesDePublicacion}.`;
    case "estimado":
      return `Los valores de ${t.mes} son una estimación: los de hoy más la inflación publicada, y para lo que falta repetimos la del último mes. ARCA publica la tabla oficial a mediados de ${t.mesDePublicacion}.`;
  }
}

function Resultado({ r, t }: { r: Comparado; t: DatosDelTramite }) {
  const rige = t.estado === "vigente";
  const unos = t.estado === "estimado" ? "unos " : "";
  const ambar = r.movimiento === "sube";
  const faltan = t.faltan.length === 1 ? `la inflación de ${t.faltan[0]}` : `la inflación de ${t.faltan.length} meses`;
  const filas =
    rige && r.movimiento === "igual"
      ? [[`Cuota mensual (categoría ${r.hoy.cat})`, formatARS(r.cuotaHoy.total, 0)]]
      : [
          [`Cuota de hoy (categoría ${r.hoy.cat})`, formatARS(r.cuotaHoy.total, 0)],
          [`Cuota ${rige ? "nueva" : `desde ${t.mes}`} (categoría ${r.nueva.cat})`, `${unos}${formatARS(r.cuotaNueva.total, 0)}`],
        ];

  return (
    <div className="space-y-4">
      <div className={`rounded-lg p-4 ${ambar ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`}>
        <p className="font-semibold">{titulo(r)}</p>
        <p className="mt-1 text-sm">{explicacion(r, t)}</p>
      </div>

      {r.otraPosible && (
        <p className="rounded-lg border border-zinc-200 p-4 text-sm text-zinc-600">
          <strong className="font-semibold text-zinc-800">Estás cerca del límite.</strong> Falta publicar {faltan}: según
          cuánto dé, te puede tocar la categoría {r.otraPosible}. Volvé a mirar a mediados de {t.mesDePublicacion}, cuando
          ARCA publique la tabla.
        </p>
      )}

      <dl className="space-y-1.5 rounded-lg bg-zinc-50 p-4 text-sm">
        {filas.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="flex justify-between gap-4">
            <dt className="text-zinc-600">{etiqueta}</dt>
            <dd className="text-right font-medium tabular-nums text-zinc-900">{valor}</dd>
          </div>
        ))}
        {filas.length > 1 && (
          <div className="flex justify-between gap-4 border-t border-zinc-200 pt-1.5">
            <dt className="font-semibold text-zinc-800">Diferencia por mes</dt>
            <dd
              className={`text-right font-semibold tabular-nums ${
                r.diferencia > 0 ? "text-amber-700" : r.diferencia < 0 ? "text-emerald-700" : "text-zinc-900"
              }`}
            >
              {r.diferencia > 0 ? "+" : ""}
              {formatARS(r.diferencia, 0)}
            </dd>
          </div>
        )}
      </dl>

      <p className="text-xs text-zinc-500">
        {origen(t)} La categoría también depende de la superficie, la energía y los alquileres: si alguno supera el de la
        categoría sugerida, te corresponde una mayor.{" "}
        <Link href="/monotributo/aumento" className="text-emerald-700 underline underline-offset-2">
          Ver los valores de las 11 categorías
        </Link>
        .
      </p>
    </div>
  );
}

export function CalculadoraRecategorizacion({ oferta, tramite }: { oferta?: DatosOferta; tramite: DatosDelTramite }) {
  const [catActual, setCatActual] = useState("");
  const [facturacionInput, setFacturacionInput] = useState("");
  const [tocado, setTocado] = useState(false);
  const [actividad, setActividad] = useState<Actividad>("servicios");
  const [relacionDependencia, setRelacionDependencia] = useState(false);

  const facturacion = useMemo(() => parseMonto(facturacionInput), [facturacionInput]);
  const resultado = useMemo(
    () =>
      catActual && facturacion > 0
        ? compararTramite(catActual, facturacion, actividad, relacionDependencia, tramite)
        : null,
    [catActual, facturacion, actividad, relacionDependencia, tramite]
  );

  const datosCompra = useMemo(
    () =>
      resultado?.tipo === "ok"
        ? prefill.validar({ actividad, categoriaActual: catActual, dependencia: relacionDependencia, facturacion })
        : null,
    [resultado, actividad, catActual, relacionDependencia, facturacion]
  );
  useEffect(() => {
    if (!tocado || !oferta) return;
    if (datosCompra) recordarDatosCompra("planilla-monotributo", datosCompra);
    else olvidarDatosCompra("planilla-monotributo");
  }, [tocado, oferta, datosCompra]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="space-y-5">
          <div>
            <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
              <div>
                <label htmlFor="cat-actual" className="block text-sm font-semibold text-zinc-800">
                  ¿En qué categoría estás hoy?
                </label>
                <select
                  id="cat-actual"
                  value={catActual}
                  onChange={(e) => setCatActual(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-lg font-medium text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
                >
                  <option value="">Elegí tu categoría</option>
                  {CATEGORIAS.map((c) => (
                    <option key={c.cat} value={c.cat}>
                      Categoría {c.cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fact-recat" className="block text-sm font-semibold text-zinc-800">
                  ¿Cuánto facturaste entre {tramite.dozeMeses}?
                </label>
                <div className="relative mt-2">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-zinc-400">$</span>
                  <input
                    id="fact-recat"
                    inputMode="numeric"
                    placeholder="Ej: 25.000.000"
                    aria-describedby="fact-recat-ayuda"
                    value={facturacionInput}
                    onChange={(e) => {
                      setFacturacionInput(e.target.value);
                      setTocado(true);
                    }}
                    className="w-full rounded-lg border border-zinc-300 py-2.5 pl-7 pr-3 text-lg font-medium text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
                  />
                </div>
              </div>
            </div>
            <p id="fact-recat-ayuda" className="mt-2 text-xs text-zinc-500">
              Son los doce meses que mira ARCA en este trámite. Sumá todas tus facturas, sin restar gastos
              {tramite.periodoCerrado ? "." : ", y estimá lo que falta hasta que termine el período."}
            </p>
          </div>

          <fieldset>
            <legend className="text-sm font-semibold text-zinc-800">¿Cuál es tu actividad?</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  ["servicios", "Prestación de servicios"],
                  ["venta", "Venta de productos"],
                ] as const
              ).map(([valor, etiqueta]) => (
                <button
                  key={valor}
                  type="button"
                  onClick={() => setActividad(valor)}
                  aria-pressed={actividad === valor}
                  className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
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
              checked={relacionDependencia}
              onChange={(e) => setRelacionDependencia(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-emerald-600"
            />
            <span>
              Además trabajo en relación de dependencia
              <span className="block text-xs text-zinc-500">
                Si tenés un empleo registrado, tu cuota solo incluye el impuesto integrado.
              </span>
            </span>
          </label>
        </div>

        {resultado && (
          <div className="mt-6 border-t border-zinc-100 pt-5" aria-live="polite">
            {resultado.tipo === "excedido" ? (
              <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
                <p className="font-semibold">Superás el tope del monotributo</p>
                <p className="mt-1">
                  Con más de {formatARS(resultado.tope, 0)} facturados en doce meses quedás excluido del régimen: no te
                  corresponde recategorizarte sino pasar al Régimen General (responsable inscripto). Consultalo con un
                  contador cuanto antes.
                </p>
              </div>
            ) : (
              <Resultado r={resultado} t={tramite} />
            )}
          </div>
        )}
      </div>

      {oferta && datosCompra && (
        <OfertaMonotributo oferta={oferta} desde="monotributo-recategorizacion" datos={datosCompra} />
      )}
    </div>
  );
}
