"use client";

import { useEffect, useSyncExternalStore } from "react";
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

  useEffect(() => {
    if (donde === "pagado") olvidarPagoPendiente();
  }, [donde]);

  if (!crudo || donde) return null;
  return <Panel key={crudo} crudo={crudo} onCerrar={olvidarPagoPendiente} />;
}
