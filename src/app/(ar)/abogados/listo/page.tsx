import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Pago recibido", robots: { index: false } };

export default async function Listo({ searchParams }: { searchParams: Promise<{ pendiente?: string }> }) {
  const { pendiente } = await searchParams;
  return (
    <article className="mx-auto max-w-xl space-y-4 py-10 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20">
        <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-5">
          <path d="m4.5 10.5 3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <h1 className="text-titular font-bold tracking-tight text-zinc-950">{pendiente ? "Tu pago está en proceso" : "Listo, tu estudio ya está activo"}</h1>
      <p className="text-[15px] leading-relaxed text-pretty text-zinc-600">
        {pendiente
          ? "Apenas MercadoPago lo apruebe te llega un mail y empezás a recibir los pedidos de tu provincia."
          : "En unos segundos te llega un mail de confirmación. Desde ahora, cada pedido de tu provincia te llega a ese mail con el WhatsApp de la persona."}
      </p>
      <Link href="/indemnizacion" className="inline-block text-sm font-semibold text-emerald-700 hover:underline">
        Ver lo que ve el trabajador →
      </Link>
    </article>
  );
}
