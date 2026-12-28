// Una línea pegada al resultado para el que paga el sueldo. La oferta entera va después del detalle y en un
// teléfono son unos mil píxeles más abajo: el que vino a sacar una cuenta no llega a enterarse de que existe.
export function AtajoOferta({ slug, pregunta, respuesta }: { slug: string; pregunta: string; respuesta: string }) {
  return (
    <a
      href={`#oferta-${slug}`}
      className="group flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm leading-snug text-zinc-600 outline-none transition-colors hover:border-emerald-300 hover:bg-emerald-50/60 focus-visible:shadow-[var(--ca-ring)]"
    >
      <span>
        <span className="font-semibold text-zinc-900">{pregunta}</span> {respuesta}
      </span>
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="size-4 shrink-0 text-emerald-700 transition-transform duration-300 ease-[var(--ease-fluid)] group-hover:translate-y-0.5"
      >
        <path d="M8 3v9.5M4 8.75 8 12.75l4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </a>
  );
}
