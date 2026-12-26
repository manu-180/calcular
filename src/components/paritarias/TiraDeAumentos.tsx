import { nombrePeriodo, type Periodo } from "@/lib/inflacion";

const MES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const pct = (n: number) => `+${n.toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;

export function TiraDeAumentos({
  meses,
  aumentos,
  hoy,
  gremio,
  fila,
}: {
  meses: readonly Periodo[];
  aumentos: ReadonlyMap<Periodo, number>;
  hoy: Periodo;
  gremio: string;
  fila: number;
}) {
  return (
    <ol aria-label={`Aumento de ${gremio}, mes por mes`} className="grid grid-cols-6 gap-1 sm:gap-1.5">
      {meses.map((p, i) => {
        const a = aumentos.get(p);
        const esHoy = p === hoy;
        const color = a === undefined
          ? "ca-par-sin text-zinc-500 ring-1 ring-inset ring-zinc-300"
          : esHoy
            ? "bg-emerald-700 text-white"
            : p < hoy
              ? "bg-zinc-100 text-zinc-600"
              : "bg-emerald-50 text-emerald-900 ring-1 ring-inset ring-emerald-600/20";
        return (
          <li
            key={p}
            aria-current={esHoy ? "date" : undefined}
            style={{ ["--i" as string]: i + fila * 2 }}
            className={`ca-par-mes flex h-[3.75rem] min-w-0 flex-col items-center justify-center rounded-lg ${color}`}
          >
            <span className="sr-only">
              {nombrePeriodo(p)}: {a === undefined ? "todavía sin acuerdo" : `sube ${pct(a)}`}
            </span>
            <span aria-hidden className="text-[11px] leading-none">
              {MES_CORTO[Number(p.slice(5)) - 1]}
            </span>
            <span
              aria-hidden
              className={`mt-1.5 whitespace-nowrap leading-none tabular-nums ${a === undefined ? "text-[11px] sm:text-xs" : "text-[13px] font-semibold sm:text-[15px]"}`}
            >
              {a === undefined ? "a firmar" : pct(a)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
