import type { Metadata } from "next";
import Link from "next/link";
import { PRODUCTOS } from "@/lib/mp";
import { ofertaDe } from "@/lib/suscripcion/catalogo";
import { suscripcionPorId, tokenValido } from "@/lib/suscripcion/servidor";
import { Baja } from "./Baja";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dar de baja la suscripción",
  robots: { index: false, follow: false },
};

const fecha = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" }) : null;

export default async function PaginaBaja({ searchParams }: { searchParams: Promise<{ s?: string; t?: string }> }) {
  const { s: id, t } = await searchParams;
  const s = await suscripcionPorId(id).catch(() => null);
  if (!s || !tokenValido(s, t)) {
    return (
      <section className="mx-auto max-w-xl py-14 text-center">
        <h1 className="mb-3 text-3xl font-bold tracking-tight text-zinc-900">Enlace vencido o incompleto</h1>
        <p className="text-zinc-600">
          Usá el enlace del pie de cualquier mail de la suscripción, o{" "}
          <Link href="/contacto" className="font-semibold text-emerald-700 underline">
            escribinos
          </Link>{" "}
          y la damos de baja nosotros.
        </p>
      </section>
    );
  }
  return (
    <Baja
      s={s.id}
      t={t ?? ""}
      nombre={ofertaDe(s.producto)?.nombre ?? ""}
      yaDadaDeBaja={s.estado === "cancelada"}
      hasta={s.activada_at ? fecha(s.proximo_cobro_at) : null}
      landing={PRODUCTOS[s.producto].rutaLanding}
    />
  );
}
