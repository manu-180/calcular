"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DeshacerToast, type ControlDeshacer } from "@/components/ui/DeshacerToast";
import { escalaVigente } from "@/data/casas-particulares";
import {
  actualizarEmpleada,
  borrarMisDatos,
  cancelarMiSuscripcion,
  terminarRelacion,
  type EstadoForm,
} from "@/app/(ar)/liquidador-casas-particulares/acciones";
import type { FilaEmpleada } from "@/lib/liquidador/servidor";
import { enviarSinReset } from "@/lib/enviar-sin-reset";

const ESPERA = 6000;
const campo =
  "mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10";
const botonSec =
  "inline-flex min-h-10 items-center rounded-lg px-3.5 text-sm font-medium text-zinc-700 outline-none transition-[background-color,transform] duration-150 hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-emerald-600/40 active:scale-[0.98]";

/**
 * Una acción que no se puede volver atrás en MP (cancelar) o en la base (borrar) espera 6 segundos con
 * Deshacer antes de salir: el toque es optimista y la persona tiene cómo arrepentirse.
 */
function useDiferida(ejecutar: () => Promise<{ ok: boolean }>, texto: string) {
  const [pendiente, setPendiente] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [anuncio, setAnuncio] = useState("");
  const [error, setError] = useState(false);
  const [, empezar] = useTransition();
  const router = useRouter();
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!pendiente || pausado) return;
    timer.current = window.setTimeout(() => {
      setPendiente(false);
      empezar(async () => {
        const r = await ejecutar();
        if (!r.ok) setError(true);
        router.refresh();
      });
    }, ESPERA);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [pendiente, pausado, ejecutar, router]);

  const control: ControlDeshacer = {
    ultima: pendiente ? { texto, clave: 1 } : null,
    anuncio,
    deshacer: () => {
      setPendiente(false);
      setAnuncio("Listo, no se hizo.");
    },
    pausar: setPausado,
  };
  return {
    pendiente,
    error,
    disparar: () => {
      setError(false);
      setPendiente(true);
      setAnuncio(`${texto}. Podés deshacerlo.`);
    },
    control,
  };
}

export function CancelarSuscripcion() {
  const d = useDiferida(cancelarMiSuscripcion, "Cancelando la suscripción");
  return (
    <>
      <button type="button" onClick={d.disparar} disabled={d.pendiente} className={botonSec}>
        {d.pendiente ? "Cancelando…" : "Cancelar suscripción"}
      </button>
      {d.error && <p className="text-sm text-rose-700">No pudimos cancelarla. Probá de nuevo o escribinos.</p>}
      <DeshacerToast control={d.control} />
    </>
  );
}

export function BorrarDatos() {
  const d = useDiferida(borrarMisDatos, "Borrando tus datos");
  return (
    <>
      <button type="button" onClick={d.disparar} disabled={d.pendiente} className={`${botonSec} text-rose-700 hover:bg-rose-50`}>
        {d.pendiente ? "Borrando…" : "Borrar mis datos y los de mis empleadas"}
      </button>
      {d.error && <p className="text-sm text-rose-700">No pudimos borrarlos. Probá de nuevo o escribinos.</p>}
      <DeshacerToast control={d.control} />
    </>
  );
}

function Mensaje({ estado }: { estado: EstadoForm }) {
  if (estado.estado === "inicial") return null;
  return (
    <p role="status" className={`text-sm ${estado.estado === "error" ? "text-rose-700" : "text-emerald-700"}`}>
      {estado.mensaje}
    </p>
  );
}

export function EditarEmpleada({ e }: { e: FilaEmpleada }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion, enviando] = useActionState<EstadoForm, FormData>(actualizarEmpleada, { estado: "inicial" });
  return (
    <div>
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} className={botonSec}>
        Cambiar datos
      </button>
      {abierto && (
        <form action={accion} onSubmit={enviarSinReset(accion)} className="mt-3 grid gap-3 rounded-xl bg-zinc-50 p-4 sm:grid-cols-2 motion-safe:animate-[ca-col_0.26s_var(--ease-fluid)_backwards]">
          <input type="hidden" name="id" value={e.id} />
          <input type="hidden" name="ingreso" value={e.fecha_ingreso} />
          <input type="hidden" name="cuil" value={e.cuil ?? ""} />
          <label className="text-sm text-zinc-700 sm:col-span-2">
            Nombre
            <input name="trabajadora" defaultValue={e.nombre} className={campo} />
          </label>
          <label className="text-sm text-zinc-700">
            Qué hace
            <select name="categoria" defaultValue={e.categoria_id} className={campo}>
              {escalaVigente().map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>
          </label>
          <label className="text-sm text-zinc-700">
            Modalidad
            <select name="modalidad" defaultValue={e.modalidad} className={campo}>
              <option value="con-retiro">Con retiro</option>
              <option value="sin-retiro">Sin retiro</option>
            </select>
          </label>
          <label className="text-sm text-zinc-700">
            Horas por semana
            <input name="horas" inputMode="decimal" defaultValue={String(e.horas_semanales)} className={campo} />
          </label>
          <label className="text-sm text-zinc-700">
            Le pagás por mes
            <input name="pactado" inputMode="numeric" placeholder="Mínimo de la escala" defaultValue={e.sueldo_pactado ? String(e.sueldo_pactado) : ""} className={campo} />
          </label>
          <input type="hidden" name="condicion" value={e.condicion} />
          <label className="flex items-center gap-2 text-sm text-zinc-700 sm:col-span-2">
            <input type="checkbox" name="zona" value="si" defaultChecked={e.zona_desfavorable} className="h-4 w-4 accent-emerald-700" />
            Patagonia o Patagones
          </label>
          <div className="flex items-center gap-3 sm:col-span-2">
            <button type="submit" disabled={enviando} className="min-h-10 rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white transition-[transform,background-color] hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-60">
              {enviando ? "Guardando…" : "Guardar"}
            </button>
            <Mensaje estado={estado} />
          </div>
        </form>
      )}
    </div>
  );
}

export function TerminarRelacion({ e, habilitado }: { e: FilaEmpleada; habilitado: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion, enviando] = useActionState<EstadoForm, FormData>(terminarRelacion, { estado: "inicial" });
  return (
    <div>
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} className={botonSec}>
        Terminar la relación
      </button>
      {abierto && (
        <form action={accion} onSubmit={enviarSinReset(accion)} className="mt-3 grid gap-3 rounded-xl bg-zinc-50 p-4 sm:grid-cols-2 motion-safe:animate-[ca-col_0.26s_var(--ease-fluid)_backwards]">
          <input type="hidden" name="id" value={e.id} />
          <label className="text-sm text-zinc-700">
            Último día de trabajo
            <input type="date" name="egreso" min={e.fecha_ingreso} className={campo} required />
          </label>
          <label className="text-sm text-zinc-700">
            Motivo
            <select name="motivo" defaultValue="renuncia" className={campo}>
              <option value="renuncia">Renunció</option>
              <option value="despido">Despido sin causa</option>
              <option value="mutuo-acuerdo">Mutuo acuerdo</option>
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button type="submit" disabled={enviando || !habilitado} className="min-h-10 rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white transition-[transform,background-color] hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-60">
              {enviando ? "Calculando…" : "Calcular la liquidación final"}
            </button>
            {!habilitado && <p className="text-sm text-zinc-500">Viene con la suscripción.</p>}
            <Mensaje estado={estado} />
          </div>
        </form>
      )}
    </div>
  );
}
