"use client";

import { lazy, Suspense } from "react";
import { enlacesDe, type TemaPatrocinado } from "@/lib/patrocinados";

const Bloque = lazy(() => import("./PatrocinadosBloque"));

// Va debajo del resultado y de la planilla, nunca antes: el producto propio paga ~100 veces más que un clic
// afuera (src/lib/paginas-que-venden.ts). Sin la env var de ningún socio del tema, el bloque no existe y su
// JS nunca se baja.
export function Patrocinados({ tema, desde, visible }: { tema: TemaPatrocinado; desde: string; visible: boolean }) {
  const enlaces = enlacesDe(tema);
  if (!visible || !enlaces.length) return null;
  return (
    <Suspense fallback={null}>
      <Bloque tema={tema} desde={desde} enlaces={enlaces} />
    </Suspense>
  );
}
