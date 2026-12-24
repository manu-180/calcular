import type { ContraPrecios } from "@/lib/paritarias";

const pct = (n: number) => `${n.toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

export function ContraLosPrecios({ gremios, inflacion }: { gremios: ContraPrecios[]; inflacion: number }) {
  const tope = Math.max(inflacion, ...gremios.map((g) => g.aumento)) * 1.04;
  const ancho = (n: number) => `${Math.max(0, (n / tope) * 100)}%`;
  return (
    <div className="ca-par-precios rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
      <div aria-hidden className="relative h-9">
        <span
          className="absolute bottom-0 border-l-2 border-zinc-900 pb-1 pl-2 text-xs font-medium leading-tight text-zinc-900"
          style={{ left: ancho(inflacion), translate: inflacion / tope > 0.6 ? "calc(-100% + 2px) 0" : undefined, borderLeftWidth: inflacion / tope > 0.6 ? 0 : undefined, borderRight: inflacion / tope > 0.6 ? "2px solid" : undefined, paddingRight: inflacion / tope > 0.6 ? 8 : undefined }}
        >
          Los precios
          <br />
          {pct(inflacion)}
        </span>
      </div>
      <ul className="space-y-4 pb-1">
        {gremios.map((g, i) => {
          const d = Math.round((g.aumento - inflacion) * 10) / 10;
          return (
            <li key={g.id}>
              <div className="relative h-7">
                <span
                  aria-hidden
                  style={{ width: ancho(g.aumento), ["--i" as string]: i }}
                  className="ca-par-barra absolute inset-y-1.5 left-0 rounded-r bg-emerald-600"
                />
                <span aria-hidden className="absolute -inset-y-2 w-0.5 -translate-x-full bg-zinc-900" style={{ left: ancho(inflacion) }} />
              </div>
              <p className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
                <span className="font-medium text-zinc-900">
                  {g.quien}: <span className="tabular-nums">+{pct(g.aumento)}</span>
                </span>
                <span className="text-zinc-600">
                  {d === 0
                    ? "empató con los precios"
                    : `${Math.abs(d).toLocaleString("es-AR")} puntos ${d > 0 ? "arriba de los precios" : "abajo de los precios"}`}
                </span>
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
