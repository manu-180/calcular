"use client";

import { useState } from "react";

export function Generador({ convenios }: { convenios: { id: string; nombre: string }[] }) {
  const [id, setId] = useState(convenios[0].id);
  const [copiado, setCopiado] = useState(false);
  const src = `https://calcular.ar/widget/${id}`;
  const codigo = `<iframe src="${src}" title="Escala de convenio" width="100%" height="330" style="border:0;max-width:460px" loading="lazy"></iframe>`;
  return (
    <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_460px] lg:items-start">
      <div className="space-y-5">
        <label className="block">
          <span className="text-sm font-medium text-zinc-700">Convenio</span>
          <select
            value={id}
            onChange={(e) => {
              setId(e.target.value);
              setCopiado(false);
            }}
            className="mt-2 min-h-12 w-full rounded-xl bg-white px-3.5 text-[15px] ring-1 ring-zinc-900/10 outline-none focus:shadow-[var(--ca-ring)]"
          >
            {convenios.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </label>
        <div className="overflow-hidden rounded-2xl bg-zinc-950 shadow-[var(--shadow-alzada)]">
          <pre className="overflow-auto whitespace-pre-wrap break-all p-4 font-mono text-[12.5px] leading-relaxed text-emerald-200/90">{codigo}</pre>
          <div className="border-t border-white/10 p-3">
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(codigo).then(() => setCopiado(true))}
              className="min-h-10 w-full rounded-xl bg-white text-sm font-semibold text-zinc-900 outline-none transition-[background-color,transform] hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-emerald-300 active:scale-[0.98]"
            >
              {copiado ? "Copiado" : "Copiar código"}
            </button>
          </div>
        </div>
      </div>
      <iframe key={id} src={`/widget/${id}`} title="Vista previa del widget" className="h-[330px] w-full rounded-2xl" />
    </div>
  );
}
