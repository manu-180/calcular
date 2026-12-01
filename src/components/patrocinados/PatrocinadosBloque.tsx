"use client";

import { useId } from "react";
import { rastrear } from "@/lib/rastreo";
import { TITULOS, type EnlacePatrocinado, type TemaPatrocinado } from "@/lib/patrocinados";

export default function PatrocinadosBloque({
  tema,
  desde,
  enlaces,
}: {
  tema: TemaPatrocinado;
  desde: string;
  enlaces: readonly EnlacePatrocinado[];
}) {
  const id = useId();
  const titulo = TITULOS[tema][desde] ?? "Servicios que pueden servirte";
  return (
    <aside aria-labelledby={id} className="rounded-2xl bg-white/60 p-5 ring-1 ring-zinc-900/[0.07] sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <p id={id} className="text-[0.9375rem] font-semibold text-zinc-900 [text-wrap:balance]">
          {titulo}
        </p>
        <span className="shrink-0 rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-zinc-500 ring-1 ring-zinc-900/10">
          Enlaces patrocinados
        </span>
      </div>
      <ul className="mt-3 grid gap-1 sm:grid-cols-2 sm:gap-x-4">
        {enlaces.map(({ socio, url }) => (
          <li key={socio.id} data-oferta={`afiliado-${socio.id}`}>
            <a
              href={url}
              rel="sponsored noopener"
              target="_blank"
              onClick={() => rastrear("afiliado_clic", { props: { socio: socio.id, desde } })}
              className="group -mx-3 grid min-h-11 grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl p-3 transition-colors duration-300 hover:bg-zinc-900/[0.035] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              <span
                aria-hidden="true"
                className="grid size-9 place-items-center rounded-lg bg-zinc-900/[0.045] text-[0.8125rem] font-semibold text-zinc-700"
              >
                {socio.nombre.slice(0, 1)}
              </span>
              <span className="min-w-0">
                <span className="block text-[0.9375rem] font-semibold text-zinc-900">{socio.nombre}</span>
                <span className="block text-sm leading-snug text-zinc-600 [text-wrap:pretty]">{socio.texto}</span>
              </span>
              <svg
                viewBox="0 0 16 16"
                width="16"
                height="16"
                aria-hidden="true"
                className="text-zinc-400 transition-[transform,color] duration-300 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-emerald-700 motion-reduce:transition-none"
              >
                <path d="M6 3.5H3.5v9h9V10M9 3.5h3.5V7M12.5 3.5 7 9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="sr-only">(se abre en otra pestaña)</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs leading-relaxed text-zinc-500">
        calcular.ar puede cobrar una comisión si abrís una cuenta desde estos enlaces. A vos no te cuesta nada. No es
        asesoramiento financiero.
      </p>
    </aside>
  );
}
