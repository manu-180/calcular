"use client";

import { useEffect, useRef, useState } from "react";

const formato = (n: number) => `$${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** El total corre hasta el valor nuevo en vez de saltar: se ve que el recibo se recalculó. */
export function NumeroVivo({ valor }: { valor: number }) {
  const [mostrado, setMostrado] = useState(valor);
  const desde = useRef(valor);

  useEffect(() => {
    const inicio = desde.current;
    if (inicio === valor || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      desde.current = valor;
      setMostrado(valor);
      return;
    }
    const t0 = performance.now();
    const dur = 420;
    let raf = 0;
    const paso = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 4);
      const v = inicio + (valor - inicio) * e;
      setMostrado(p === 1 ? valor : Math.round(v * 100) / 100);
      desde.current = p === 1 ? valor : v;
      if (p < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor]);

  return <>{formato(mostrado)}</>;
}
