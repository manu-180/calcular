import Link from "next/link";
import { formatPct } from "@/lib/formato";
import { avisoDeAumento } from "@/lib/monotributo-aumento";

export function AvisoAumento() {
  const a = avisoDeAumento();
  if (!a) return null;
  return (
    <Link
      href="/monotributo/aumento"
      className="group flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white px-4 py-3.5 text-sm text-zinc-600 shadow-sm transition-colors hover:border-emerald-400"
    >
      <span>
        <strong className="font-semibold text-zinc-900">
          En {a.mes} aumenta {a.exacto ? "" : "cerca de "}
          {formatPct((a.coeficiente - 1) * 100, 1)}.
        </strong>{" "}
        Mirá cuánto vas a pagar en tu categoría.
      </span>
      <span aria-hidden className="text-emerald-700 transition-transform group-hover:translate-x-0.5">
        →
      </span>
    </Link>
  );
}
