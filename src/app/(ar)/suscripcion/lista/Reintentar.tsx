"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// A veces MP vuelve a la página antes de autorizar la suscripción: se re-consulta sola unas cuantas
// veces en vez de dejar a la persona mirando un «esperando».
export function Reintentar() {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const t = window.setInterval(() => {
      if (++n > 8) window.clearInterval(t);
      else router.refresh();
    }, 4000);
    return () => window.clearInterval(t);
  }, [router]);
  return <span aria-hidden className="ca-sus-espera mx-auto mt-6 block h-1 w-40 overflow-hidden rounded-full bg-zinc-200" />;
}
