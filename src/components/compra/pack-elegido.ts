"use client";

import { useSyncExternalStore } from "react";

// Si la persona marcó el pack del empleador para una planilla. Vive fuera de React porque la misma
// página tiene varios botones de compra (hero, cierre, barra móvil) y todos cobran lo mismo que
// muestra la casilla. sessionStorage: volver con «atrás» desde MercadoPago respeta lo elegido.

const CLAVE = (slug: string) => `ca_pack_${slug}`;
const oyentes = new Set<() => void>();

export function packElegido(slug: string): boolean {
  try {
    return typeof window !== "undefined" && sessionStorage.getItem(CLAVE(slug)) === "1";
  } catch {
    return false;
  }
}

export function elegirPack(slug: string, si: boolean): void {
  try {
    if (si) sessionStorage.setItem(CLAVE(slug), "1");
    else sessionStorage.removeItem(CLAVE(slug));
  } catch {
    // sin storage (modo privado estricto): la casilla sigue andando en esta página por el aviso de abajo
  }
  memoria.set(slug, si);
  oyentes.forEach((f) => f());
}

const memoria = new Map<string, boolean>();

function leer(slug: string): boolean {
  return memoria.get(slug) ?? packElegido(slug);
}

function suscribir(f: () => void) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

export function usePackElegido(slug: string): boolean {
  return useSyncExternalStore(
    suscribir,
    () => leer(slug),
    () => false,
  );
}

/** Para `camposCompra`: el POST lleva `pack=1` sólo si la casilla está marcada. */
export function packParaCompra(slug: string): string {
  return leer(slug) ? "1" : "";
}
