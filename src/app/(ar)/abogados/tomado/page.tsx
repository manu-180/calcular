import type { Metadata } from "next";

export const metadata: Metadata = { title: "Pedido tomado", robots: { index: false } };

export default function Tomado() {
  return (
    <article className="mx-auto max-w-xl space-y-3 py-10 text-center">
      <h1 className="text-titular font-bold tracking-tight text-zinc-950">Anotado: el caso es tuyo</h1>
      <p className="text-[15px] leading-relaxed text-pretty text-zinc-600">
        Escribile hoy por WhatsApp desde el botón del mail. La persona sabe que la primera revisión no tiene costo.
      </p>
    </article>
  );
}
