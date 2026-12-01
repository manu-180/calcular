import { createHash } from "node:crypto";
import { MESES_COMERCIO } from "@/data/convenios/comercio";
import { MESES_UOCRA } from "@/data/convenios/uocra";
import { MESES_UOCRA_577 } from "@/data/convenios/uocra-577";
import { ESCALAS_POR_MES as ESCALAS_CAMIONEROS, MESES_CAMIONEROS } from "@/data/convenios/camioneros";
import { ESCALAS_POR_MES as ESCALAS_CASAS } from "@/data/casas-particulares";
import type { ProductoSlug } from "@/lib/mp";

export type Version = { huella: string; ultimaEscala: string };

// La huella sale de las escalas, no del .xlsx: el archivo se regenera en cada build y cambiar un
// texto de la hoja «Fuentes» no es una escala nueva por la que valga escribirle a nadie.
function huella(datos: unknown): string {
  return createHash("sha256").update(JSON.stringify(datos)).digest("hex").slice(0, 24);
}

function ultima<T extends { etiqueta: string }>(meses: readonly T[]): string {
  return meses[meses.length - 1]?.etiqueta ?? "";
}

export function versionActual(slug: ProductoSlug): Version | null {
  switch (slug) {
    case "planilla-comercio":
      return { huella: huella(MESES_COMERCIO), ultimaEscala: ultima(MESES_COMERCIO) };
    case "planilla-uocra":
      return { huella: huella([MESES_UOCRA, MESES_UOCRA_577]), ultimaEscala: ultima(MESES_UOCRA) };
    case "planilla-camioneros":
      return { huella: huella([MESES_CAMIONEROS, ESCALAS_CAMIONEROS]), ultimaEscala: ultima(MESES_CAMIONEROS) };
    case "planilla-casas-particulares":
      return { huella: huella(ESCALAS_CASAS), ultimaEscala: ultima(ESCALAS_CASAS) };
    default:
      return null;
  }
}

/** Las últimas `n` escalas del convenio, de la más vieja a la más nueva, para mostrarlas en la oferta. */
export function ultimasEscalas(slug: ProductoSlug, n = 3): string[] {
  const meses: readonly { etiqueta: string }[] =
    slug === "planilla-comercio"
      ? MESES_COMERCIO
      : slug === "planilla-uocra"
        ? MESES_UOCRA
        : slug === "planilla-camioneros"
          ? MESES_CAMIONEROS
          : slug === "planilla-casas-particulares"
            ? ESCALAS_CASAS
            : [];
  return meses.slice(-n).map((m) => m.etiqueta);
}
