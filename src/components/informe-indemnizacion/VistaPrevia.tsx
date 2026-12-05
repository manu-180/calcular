"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { parseMonto } from "@/lib/formato";
import { leerDatosCompra, recordarDatosCompra } from "@/lib/prefill/cliente";
import { datosDeLaCalculadora, prefill, type Datos } from "@/lib/prefill/indemnizacion";
import { CASO_EJEMPLO, SLUG_INFORME, armarInforme } from "@/app/(ar)/informes/indemnizacion/_modelo";
import { InformeIndemnizacionDocumento } from "@/components/informe-indemnizacion/Documento";

// Vista previa REAL: el mismo componente que se entrega, con el caso de ejemplo o, si la persona
// viene de la calculadora, con sus números. El HTML del servidor siempre trae el ejemplo (no conoce
// el localStorage); el cambio pasa adentro de una caja de alto fijo, así no mueve la página.
//
// Los tres campos de arriba existen porque desempleo, renuncia y delegado gremial mandan gente acá
// prometiendo «lo ves con tus números antes de pagar» y sus calculadoras no guardan el caso del
// informe: sin dónde cargarlo veían el ejemplo y se iban (21 de 21 desde /desempleo en 30 días). Lo
// que se carga queda guardado igual que desde la calculadora, así la compra sale con ese caso.
const INPUT =
  "min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3.5 text-[15px] text-zinc-900 outline-none transition-colors duration-150 placeholder:text-zinc-400 hover:border-zinc-400 focus:border-emerald-500";

export function InformeIndemnizacionVistaPrevia() {
  const id = useId();
  const [propios, setPropios] = useState<Datos | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [tocado, setTocado] = useState(false);
  const [sueldoInput, setSueldoInput] = useState("");
  const [ingresoISO, setIngresoISO] = useState("");
  const [despidoISO, setDespidoISO] = useState("");
  const [preaviso, setPreaviso] = useState(false);

  useEffect(() => {
    const d = prefill.validar(leerDatosCompra(SLUG_INFORME));
    // Un caso de fallecimiento no entra en este formulario de despido: se compra desde su página y
    // la entrega lo arma con su propio documento.
    if (!d || d.motivo === "fallecimiento" || !armarInforme(d)) return;
    setPropios(d);
    setSueldoInput(d.sueldo.toLocaleString("es-AR", { maximumFractionDigits: 2 }));
    setIngresoISO(d.ingreso);
    setDespidoISO(d.despido);
    setPreaviso(d.preaviso);
  }, []);

  // El tope del convenio no se pide acá: si vino de la calculadora, se conserva.
  const topeGuardado = propios?.tope ?? null;
  const cargado = useMemo(() => {
    if (!tocado) return null;
    const d = prefill.validar({
      ...datosDeLaCalculadora({
        sueldo: parseMonto(sueldoInput),
        ingresoISO,
        despidoISO,
        preavisoOtorgado: preaviso,
        conoceTope: false,
        topeInput: "",
      }),
      tope: topeGuardado,
    });
    return d && armarInforme(d) ? d : null;
  }, [tocado, sueldoInput, ingresoISO, despidoISO, preaviso, topeGuardado]);

  useEffect(() => {
    if (cargado) recordarDatosCompra(SLUG_INFORME, cargado);
  }, [cargado]);

  const editar = <T,>(set: (v: T) => void) => (v: T) => {
    setTocado(true);
    set(v);
  };

  const suyos = cargado ?? propios;
  const datos = suyos ?? CASO_EJEMPLO;
  const informe = armarInforme(datos);
  if (!informe) return null;

  return (
    <figure className="relative">
      <div role="group" aria-labelledby={`${id}-titulo`} className="mb-6 rounded-[1.5rem] bg-zinc-900/[0.035] p-1.5 ring-1 ring-zinc-900/5">
        <div className="rounded-[calc(1.5rem-0.375rem)] bg-white p-5 shadow-[var(--shadow-apoyo)] sm:p-6">
          <p id={`${id}-titulo`} className="mb-4 text-base font-semibold text-zinc-900">Miralo con tus números</p>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label htmlFor={`${id}-sueldo`} className="block text-sm text-zinc-700">
                Mejor sueldo bruto del último año
              </label>
              <div className="relative mt-1">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-zinc-400">$</span>
                <input
                  id={`${id}-sueldo`}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={18}
                  placeholder="Ej: 1.500.000"
                  value={sueldoInput}
                  onChange={(e) => editar(setSueldoInput)(e.target.value)}
                  className={`${INPUT} pl-7 tabular-nums`}
                />
              </div>
            </div>
            <div>
              <label htmlFor={`${id}-ingreso`} className="block text-sm text-zinc-700">
                Fecha de ingreso
              </label>
              <input
                id={`${id}-ingreso`}
                type="date"
                value={ingresoISO}
                onChange={(e) => editar(setIngresoISO)(e.target.value)}
                className={`${INPUT} mt-1`}
              />
            </div>
            <div>
              <label htmlFor={`${id}-despido`} className="block text-sm text-zinc-700">
                Fecha del despido
              </label>
              <input
                id={`${id}-despido`}
                type="date"
                value={despidoISO}
                onChange={(e) => editar(setDespidoISO)(e.target.value)}
                className={`${INPUT} mt-1`}
              />
            </div>
          </div>
          <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-zinc-700">
            <input
              type="checkbox"
              checked={preaviso}
              onChange={(e) => editar(setPreaviso)(e.target.checked)}
              className="size-4 accent-emerald-600"
            />
            Me dieron preaviso y lo trabajé
          </label>
        </div>
      </div>

      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-zinc-700 ring-1 ring-zinc-200">
          <span aria-hidden className={`size-1.5 rounded-full ${suyos ? "bg-emerald-500" : "bg-zinc-400"}`} />
          {suyos ? "Con tus números" : "Ejemplo: 7 años y medio de antigüedad, despido a mitad de mes"}
        </span>
        <span className="text-xs text-zinc-500">Es el informe real, no una captura</span>
      </figcaption>

      <div className="relative">
        <div
          aria-hidden
          className="absolute inset-x-6 -bottom-2 top-3 hidden rounded-[1.5rem] bg-white shadow-[var(--shadow-apoyo)] ring-1 ring-zinc-900/5 md:block md:rotate-[1.4deg]"
        />
        <div className="relative rounded-[1.75rem] bg-zinc-900/[0.035] p-1.5 ring-1 ring-zinc-900/5">
          <div
            id={id}
            className={`relative overflow-hidden rounded-[calc(1.75rem-0.375rem)] bg-white px-5 pt-7 shadow-[var(--shadow-alzada)] sm:px-10 sm:pt-10 ${
              abierto ? "pb-10" : "max-h-[36rem] sm:max-h-[42rem]"
            }`}
          >
            <InformeIndemnizacionDocumento datos={datos} informe={informe} muestra />
            {!abierto ? (
              <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-white via-white/85 to-transparent" />
            ) : null}
          </div>
        </div>
        <div className="relative -mt-7 flex justify-center">
          <button
            type="button"
            onClick={() => setAbierto((v) => !v)}
            aria-expanded={abierto}
            aria-controls={id}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-zinc-900 px-5 text-sm font-semibold text-white shadow-[var(--shadow-alzada)] transition-transform duration-200 ease-[var(--ease-snappy)] active:scale-[0.98]"
          >
            {abierto ? "Achicar la vista previa" : "Ver el informe completo"}
            <svg
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden
              className={`size-4 transition-transform duration-300 ease-[var(--ease-snappy)] ${abierto ? "rotate-180" : ""}`}
            >
              <path d="m5.5 8 4.5 4.5L14.5 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
    </figure>
  );
}
