// Catálogo del pack del empleador sin dependencias de servidor: lo leen la casilla del checkout (cliente)
// y src/lib/pack.ts (cobro y entrega). Los archivos son los de scripts/gen_pack_empleador.ts (ARCHIVO_PACK).

import type { ProductoSlug } from "@/lib/mp";

export type ConvenioPack = "comercio" | "uocra" | "camioneros" | "casas";

export type Pack = {
  convenio: ConvenioPack;
  titulo: string;
  tituloCorto: string;
  precio: number;
  archivo: string;
};

// Mismos nombres de archivo que scripts/gen_pack_empleador.ts (ARCHIVO_PACK): el check los compara.
export const PACKS: Partial<Record<ProductoSlug, Pack>> = {
  "planilla-comercio": {
    convenio: "comercio",
    titulo: "Pack del empleador Comercio: recibo, aguinaldo y liquidación final",
    tituloCorto: "Pack del empleador Comercio",
    precio: 4900,
    archivo: "pack-empleador-comercio-2026.xlsx",
  },
  "planilla-uocra": {
    convenio: "uocra",
    titulo: "Pack del empleador UOCRA: recibo, aguinaldo y liquidación final",
    tituloCorto: "Pack del empleador UOCRA",
    precio: 4900,
    archivo: "pack-empleador-uocra-2026.xlsx",
  },
  "planilla-camioneros": {
    convenio: "camioneros",
    titulo: "Pack del empleador Camioneros: recibo, aguinaldo y liquidación final",
    tituloCorto: "Pack del empleador Camioneros",
    precio: 4900,
    archivo: "pack-empleador-camioneros-2026.xlsx",
  },
  "planilla-casas-particulares": {
    convenio: "casas",
    titulo: "Pack del empleador Casas Particulares: recibo, aguinaldo y liquidación final",
    tituloCorto: "Pack del empleador Casas Particulares",
    precio: 3900,
    archivo: "pack-empleador-casas-particulares-2026.xlsx",
  },
};


export function packDe(slug: string | null | undefined): Pack | null {
  return slug && Object.prototype.hasOwnProperty.call(PACKS, slug) ? (PACKS[slug as ProductoSlug] ?? null) : null;
}
