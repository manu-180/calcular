import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/admin";
import { servicio } from "@/lib/supabase/servicio";
import { hoyAR } from "@/lib/panel/fechas";
import { armarFrescura, type DatoFrescura, type EstadoFrescura, type FilaFrescura } from "@/lib/datos-vivos/frescura-panel";
import { Bandeja, TARJETA } from "@/components/panel/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Frescura de datos",
  robots: { index: false, follow: false, nocache: true },
};

const ESTADOS: Record<EstadoFrescura, { titulo: string; punto: string; texto: (d: DatoFrescura) => string }> = {
  atrasado: { titulo: "Atrasados", punto: "bg-rose-500", texto: (d) => `Venció hace ${Math.abs(d.dias ?? 0)} ${Math.abs(d.dias ?? 0) === 1 ? "día" : "días"}. La página sigue con el último dato.` },
  esperando: { titulo: "Esperando a la fuente", punto: "bg-amber-400", texto: (d) => d.esperandoFuente ?? "La fuente todavía no publicó el dato nuevo." },
  pronto: { titulo: "Vencen esta semana", punto: "bg-amber-400", texto: (d) => (d.dias === 0 ? "Vence hoy." : `Vence en ${d.dias} ${d.dias === 1 ? "día" : "días"}.`) },
  aldia: { titulo: "Al día", punto: "bg-emerald-500", texto: (d) => `Vence ${d.venceTexto}.` },
};

async function cargar(): Promise<{ filas: FilaFrescura[]; error: string | null }> {
  const { data, error } = await servicio().from("ca_frescura").select("campo, valor_actual, vence, vence_texto, accion, esperando_fuente, visto_el").abortSignal(AbortSignal.timeout(10_000));
  if (error) return { filas: [], error: error.message };
  return {
    filas: (data ?? []).map((r) => ({
      campo: r.campo as string,
      valorActual: (r.valor_actual as string) ?? "",
      vence: (r.vence as string | null) ?? null,
      venceTexto: (r.vence_texto as string) ?? "",
      accion: (r.accion as string) ?? "",
      esperandoFuente: (r.esperando_fuente as string | null) ?? null,
      vistoEl: r.visto_el as string,
    })),
    error: null,
  };
}

export default async function FrescuraPage() {
  await requireAdmin("/dashboard/frescura");
  const { filas, error } = await cargar();
  const datos = armarFrescura(filas, hoyAR());
  const visto = filas.map((f) => f.vistoEl).sort().at(-1);
  const automaticos = datos.filter((d) => d.inventario?.automatico).length;
  const grupos = (["atrasado", "esperando", "pronto", "aldia"] as const).map((e) => ({ estado: e, items: datos.filter((d) => d.estado === e) })).filter((g) => g.items.length);

  return (
    <div className="mx-auto w-full max-w-3xl pb-10 sm:pt-4">
      <Link href="/dashboard" className="text-sm text-zinc-500 underline-offset-2 hover:underline">
        ← Panel
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-zinc-900">Frescura de los datos</h1>
      <p className="mt-1 text-sm text-zinc-500">
        {datos.length
          ? `${datos.length} datos de calcular.ar · ${automaticos} se cargan solos${visto ? ` · revisado ${new Date(visto).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short" })}` : ""}`
          : error
            ? "No pude leer la última revisión. Se guarda con cada corrida diaria de datos-vivos."
            : "Todavía no llegó la primera revisión: se guarda con la próxima corrida diaria."}
      </p>

      {grupos.map((g) => (
        <section key={g.estado} className="mt-7" aria-labelledby={`fr-${g.estado}`}>
          <h2 id={`fr-${g.estado}`} className="mb-2 flex items-center gap-2 px-1 text-[13px] font-medium text-zinc-600">
            <span className={`size-2 rounded-full ${ESTADOS[g.estado].punto}`} aria-hidden />
            {ESTADOS[g.estado].titulo} <span className="tabular-nums text-zinc-400">{g.items.length}</span>
          </h2>
          <Bandeja>
            <ul className="grid gap-1.5">
              {g.items.map((d) => (
                <li key={d.campo} className={`${TARJETA} p-4 sm:p-5`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="font-medium text-zinc-900">{d.inventario?.nombre ?? d.campo}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${d.inventario?.automatico ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-600"}`}>
                      {d.inventario?.automatico ? "Se carga solo" : "Se carga a mano"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-zinc-700">{d.valorActual}</p>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-500">{ESTADOS[d.estado].texto(d)}</p>
                  {d.estado !== "aldia" ? <p className="mt-1 text-xs leading-relaxed text-zinc-500">{d.accion}</p> : null}
                  {d.inventario ? (
                    <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-zinc-500">
                      <span>{d.inventario.cadencia}</span>
                      <a href={d.inventario.fuente} target="_blank" rel="noopener" className="underline underline-offset-2">
                        {d.inventario.organismo}
                      </a>
                      <a href={d.inventario.respaldo} target="_blank" rel="noopener" className="underline underline-offset-2">
                        respaldo
                      </a>
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </Bandeja>
        </section>
      ))}
    </div>
  );
}
