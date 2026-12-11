"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { CLAVE_PAGO_PENDIENTE, leerPendiente, rutaSinAviso } from "@/lib/retorno-pago";

// Va en el layout de todas las páginas: por eso acá sólo se mira la marca y el aviso entero se baja
// recién cuando hay una compra sin terminar.
const Panel = dynamic(() => import("./RetomarCompraPanel").then((m) => m.RetomarCompraPanel), { ssr: false });

const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

function suscribir(f: () => void) {
  oyentes.add(f);
  // Volver con «atrás» desde MercadoPago restaura la página del bfcache sin volver a montarla.
  window.addEventListener("pageshow", f);
  window.addEventListener("storage", f);
  return () => {
    oyentes.delete(f);
    window.removeEventListener("pageshow", f);
    window.removeEventListener("storage", f);
  };
}

function marca(): string | null {
  try {
    // `?pago=fallido|error` ya trae su propio aviso en la landing.
    if (new URLSearchParams(location.search).has("pago")) return null;
    const crudo = localStorage.getItem(CLAVE_PAGO_PENDIENTE);
    return leerPendiente(crudo, Date.now()) ? crudo : null;
  } catch {
    return null;
  }
}

export function olvidarPagoPendiente() {
  try {
    localStorage.removeItem(CLAVE_PAGO_PENDIENTE);
  } catch {
    // sin storage no había marca
  }
  avisar();
}

export function RetomarCompra() {
  const pathname = usePathname();
  const crudo = useSyncExternalStore(suscribir, marca, () => null);
  const donde = rutaSinAviso(pathname);

  const [sinPagar, setSinPagar] = useState<string | null>(null);

  useEffect(() => {
    if (donde === "pagado") olvidarPagoPendiente();
  }, [donde]);

  // Si la consulta falla no se muestra nada: perder un recordatorio es más barato que cobrar dos veces.
  useEffect(() => {
    const pendiente = !donde && crudo ? leerPendiente(crudo, Date.now()) : null;
    // Del storage y no de `idVisitante()`: al volver, el rastreo puede no haber arrancado todavía.
    const vid = pendiente ? localStorage.getItem("ca_vid") : null;
    if (!pendiente || !vid) return;
    const corte = new AbortController();
    fetch("/api/mp/estado", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ vid: vid.toLowerCase(), p: pendiente.slug }),
      signal: corte.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((r: { pagado?: boolean } | null) => {
        if (r?.pagado === true) olvidarPagoPendiente();
        else if (r?.pagado === false) setSinPagar(crudo);
      })
      .catch(() => {});
    return () => corte.abort();
  }, [crudo, donde, pathname]);

  if (!crudo || donde || sinPagar !== crudo) return null;
  return <Panel key={crudo} crudo={crudo} onCerrar={olvidarPagoPendiente} />;
}
