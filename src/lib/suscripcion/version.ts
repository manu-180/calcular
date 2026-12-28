import { createHash } from "node:crypto";
import { MESES_COMERCIO } from "@/data/convenios/comercio";
import { MESES_UOCRA } from "@/data/convenios/uocra";
import { MESES_UOCRA_577 } from "@/data/convenios/uocra-577";
import { ESCALAS_POR_MES as ESCALAS_CAMIONEROS, MESES_CAMIONEROS } from "@/data/convenios/camioneros";
import { ESCALAS_POR_MES as ESCALAS_CASAS } from "@/data/casas-particulares";
import { periodoActualAR, periodoDeMes } from "@/lib/hoy";
import type { ProductoSlug } from "@/lib/mp";

export type Version = { huella: string; ultimaEscala: string };

// La huella sale de las escalas, no del .xlsx: el archivo se regenera en cada build y cambiar un
// texto de la hoja «Fuentes» no es una escala nueva por la que valga escribirle a nadie. Por lo mismo
// quedan afuera los campos que no son plata: un dato descriptivo que se suma a meses ya cargados cambiaba
// la huella y les mandaba «escala nueva» a los suscriptos de una planilla que no cambió.
const NO_ES_PLATA = new Set(["cargadoISO", "aumentoPct"]);

function huella(datos: unknown): string {
  const escalas = JSON.stringify(datos, (campo, valor) => (NO_ES_PLATA.has(campo) ? undefined : valor));
  return createHash("sha256").update(escalas).digest("hex").slice(0, 24);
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

/** Las últimas `n` escalas que ya empezaron a regir, de la más vieja a la más nueva, para mostrarlas en la oferta. */
export function ultimasEscalas(slug: ProductoSlug, n = 3): string[] {
  const hoy = periodoActualAR();
  const meses: readonly { etiqueta: string; rige: boolean }[] =
    slug === "planilla-casas-particulares"
      ? ESCALAS_CASAS.map((m) => ({ etiqueta: m.etiqueta, rige: m.desdeISO.slice(0, 7) <= hoy }))
      : (slug === "planilla-comercio"
          ? MESES_COMERCIO
          : slug === "planilla-uocra"
            ? MESES_UOCRA
            : slug === "planilla-camioneros"
              ? MESES_CAMIONEROS
              : []
        ).map((m) => ({ etiqueta: m.etiqueta, rige: periodoDeMes(m) <= hoy }));
  return meses.filter((m) => m.rige).slice(-n).map((m) => m.etiqueta);
}
