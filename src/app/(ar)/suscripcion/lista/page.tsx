import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { PRODUCTOS } from "@/lib/mp";
import { ofertaDe } from "@/lib/suscripcion/catalogo";
import { enlaces, reconciliar, suscripcionPorId, tokenValido, type Suscripcion } from "@/lib/suscripcion/servidor";
import { versionActual } from "@/lib/suscripcion/version";
import { Reintentar } from "./Reintentar";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tu suscripción a la planilla",
  robots: { index: false, follow: false },
};

// Vuelta del checkout de MP (back_url). Re-consulta la suscripción a MP en el momento: no espera al
// webhook ni al cron para darle la planilla a quien acaba de pagar.
export default async function Lista({ searchParams }: { searchParams: Promise<{ s?: string; t?: string }> }) {
  const { s: id, t } = await searchParams;
  let s: Suscripcion | null = null;
  try {
    const fila = await suscripcionPorId(id);
    if (fila && tokenValido(fila, t)) s = await reconciliar(fila).catch(() => fila);
  } catch (e) {
    console.error("[suscripcion/lista]", e instanceof Error ? e.message : e);
  }

  if (!s) {
    return (
      <Marco titulo="No encontramos esa suscripción">
        <p className="text-zinc-600">
          Si acabás de pagar, revisá tu mail: la planilla te llega ahí. ¿No está?{" "}
          <Link href="/contacto" className="font-semibold text-emerald-700 underline">
            Escribinos
          </Link>
          .
        </p>
      </Marco>
    );
  }

  const o = ofertaDe(s.producto);
  const v = versionActual(s.producto);
  const e = enlaces(s);

  if (s.estado === "activa" || s.estado === "pago_rechazado") {
    return (
      <Marco titulo="Listo, ya estás suscripto" sello>
        <p className="text-lg text-zinc-600">
          Tu planilla de {o?.nombre} con la escala cargada hasta{" "}
          <strong className="text-zinc-900">{v?.ultimaEscala.toLowerCase()}</strong>. También
          te la mandamos a <strong className="text-zinc-900">{s.email}</strong>.
        </p>
        <a
          href={e.descarga}
          className="mt-6 inline-flex h-12 items-center rounded-lg bg-emerald-600 px-6 text-base font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.16)] transition-[background-color,transform] duration-200 hover:-translate-y-px hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 active:translate-y-px"
        >
          Descargar la planilla (.xlsx)
        </a>
        <p className="mt-6 text-sm text-zinc-500">Cada escala nueva te llega sola a ese mail.</p>
      </Marco>
    );
  }

  if (s.estado === "cancelada") {
    return (
      <Marco titulo="La suscripción no se completó">
        <p className="text-zinc-600">No se hizo ningún cobro.</p>
        <Link href={`${PRODUCTOS[s.producto].rutaLanding}#suscripcion`} className="mt-5 inline-block font-semibold text-emerald-700 underline">
          Volver a intentarlo
        </Link>
      </Marco>
    );
  }

  return (
    <Marco titulo="Esperando la confirmación de MercadoPago">
      <p className="text-zinc-600">Suele tardar unos segundos. Apenas se acredite, la planilla te llega a {s.email}.</p>
      <Reintentar />
    </Marco>
  );
}

function Marco({ titulo, sello, children }: { titulo: string; sello?: boolean; children: ReactNode }) {
  return (
    <section className="mx-auto max-w-xl py-14 text-center">
      {sello ? (
        <span aria-hidden className="ca-sus-sello mx-auto mb-6 grid size-14 place-items-center rounded-full bg-emerald-600 text-white">
          <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5 10 17.5 19 7.5" />
          </svg>
        </span>
      ) : null}
      <h1 className="mb-3 text-3xl font-bold tracking-tight text-zinc-900">{titulo}</h1>
      {children}
    </section>
  );
}
