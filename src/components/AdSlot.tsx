"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { vendeAlgo } from "@/lib/paginas-que-venden";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

const CLIENTE = "ca-pub-1118110129260994";
// El id del bloque existe recién cuando Google aprueba la cuenta y se crea el anuncio «In-article» en el
// panel. Hasta entonces la variable está vacía y no se pinta nada: ni un hueco reservado.
const SLOT = /^\d{6,20}$/.test(process.env.NEXT_PUBLIC_ADSENSE_SLOT_CONTENIDO ?? "")
  ? process.env.NEXT_PUBLIC_ADSENSE_SLOT_CONTENIDO!
  : null;

export function AdSlot() {
  const pathname = usePathname();
  const ins = useRef<HTMLModElement>(null);
  const apagado = !SLOT || vendeAlgo(pathname);

  useEffect(() => {
    if (apagado || !ins.current || ins.current.dataset.adStatus) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {}
  }, [apagado, pathname]);

  if (apagado) return null;
  return (
    <aside aria-label="Publicidad" className="space-y-1.5">
      <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-zinc-400">Publicidad</p>
      {/* El alto mínimo evita que el texto salte cuando llega el anuncio (CLS). */}
      <ins
        key={pathname}
        ref={ins}
        className="adsbygoogle block min-h-[280px]"
        style={{ display: "block", textAlign: "center" }}
        data-ad-client={CLIENTE}
        data-ad-slot={SLOT}
        data-ad-layout="in-article"
        data-ad-format="fluid"
      />
    </aside>
  );
}
