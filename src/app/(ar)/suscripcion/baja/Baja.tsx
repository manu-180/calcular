"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

const ESPERA = 6000;

type Estado = "lista" | "deshacible" | "enviando" | "hecha" | "error";

// Un toque da de baja; durante 6 segundos se puede deshacer y recién ahí se le avisa a MP. Si la
// persona cierra la pestaña antes, sale igual con sendBeacon. Sin JS, el formulario manda el POST.
export function Baja({
  s,
  t,
  nombre,
  yaDadaDeBaja,
  hasta,
  landing,
}: {
  s: string;
  t: string;
  nombre: string;
  yaDadaDeBaja: boolean;
  hasta: string | null;
  landing: string;
}) {
  const [estado, setEstado] = useState<Estado>(yaDadaDeBaja ? "hecha" : "lista");
  const timer = useRef<number | undefined>(undefined);

  const confirmar = useCallback(async () => {
    setEstado("enviando");
    try {
      const datos = new FormData();
      datos.set("s", s);
      datos.set("t", t);
      const r = await fetch("/api/suscripcion/baja", { method: "POST", body: datos, headers: { accept: "application/json" } });
      setEstado(r.ok ? "hecha" : "error");
    } catch {
      setEstado("error");
    }
  }, [s, t]);

  useEffect(() => {
    if (estado !== "deshacible") return;
    timer.current = window.setTimeout(confirmar, ESPERA);
    const salir = () => {
      window.clearTimeout(timer.current);
      navigator.sendBeacon("/api/suscripcion/baja", new URLSearchParams({ s, t }));
    };
    window.addEventListener("pagehide", salir);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener("pagehide", salir);
    };
  }, [estado, confirmar, s, t]);

  const hecha = estado !== "lista" && estado !== "error";

  return (
    <section className="mx-auto max-w-xl py-14 text-center">
      <h1 className="mb-3 text-3xl font-bold tracking-tight text-zinc-900">
        {hecha ? "Suscripción dada de baja" : `¿Dar de baja la planilla de ${nombre}?`}
      </h1>
      {hecha ? (
        <p className="text-zinc-600">
          No te vamos a cobrar más.{hasta ? ` La planilla sigue bajando hasta el ${hasta}.` : ""}{" "}
          <Link href={`${landing}#suscripcion`} className="font-semibold text-emerald-700 underline">
            Volver a suscribirme
          </Link>
        </p>
      ) : (
        <>
          <p className="text-zinc-600">Dejás de recibir las escalas nuevas y no se te cobra más.</p>
          <form
            action="/api/suscripcion/baja"
            method="post"
            onSubmit={(e) => {
              e.preventDefault();
              setEstado("deshacible");
            }}
            className="mt-6"
          >
            <input type="hidden" name="s" value={s} />
            <input type="hidden" name="t" value={t} />
            <button
              type="submit"
              className="h-12 rounded-lg bg-zinc-900 px-6 text-base font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.16)] transition-[background-color,transform] duration-200 hover:-translate-y-px hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 active:translate-y-px"
            >
              Dar de baja
            </button>
          </form>
          {estado === "error" ? (
            <p role="alert" className="mt-3 text-sm text-red-600">
              No pudimos darla de baja. Probá de nuevo o respondé cualquier mail de la suscripción.
            </p>
          ) : null}
        </>
      )}

      {estado === "deshacible" ? (
        <div
          role="status"
          className="ca-sus-toast fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] mx-auto flex max-w-sm items-center justify-between gap-4 overflow-hidden rounded-xl bg-zinc-900 px-4 py-3 text-sm text-white shadow-[0_8px_24px_-8px_rgba(0,0,0,0.4)]"
        >
          <span>Suscripción dada de baja</span>
          <button
            type="button"
            onClick={() => setEstado("lista")}
            className="min-h-11 rounded-md px-3 font-semibold text-emerald-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-emerald-300"
          >
            Deshacer
          </button>
          <span aria-hidden className="ca-sus-toast-barra absolute inset-x-0 bottom-0 h-0.5 origin-left bg-emerald-400" />
        </div>
      ) : null}
    </section>
  );
}
