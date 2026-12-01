import type { Metadata } from "next";
import { CONVENIOS } from "@/lib/contadores/escalas";
import { openGraphDe } from "@/lib/seo";
import { Generador } from "./Generador";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Widget gratis de escalas de convenios para tu web",
  description: "Insertá en la web de tu estudio la escala vigente de Comercio, UOCRA o Camioneros, con la fuente oficial. Gratis y siempre al día.",
  alternates: { canonical: "/contadores/widget" },
  openGraph: openGraphDe({ ruta: "/contadores/widget", titulo: "Widget de escalas para tu web", bajada: "Gratis y siempre al día" }),
};

export default function WidgetPage() {
  return (
    <main className="relative bg-[var(--ca-papel)]">
      <div aria-hidden className="ca-cuadricula pointer-events-none absolute inset-x-0 top-0 h-[520px]" />
      <div className="relative mx-auto max-w-5xl px-5 py-14 sm:px-8 lg:py-20">
        <h1 className="max-w-2xl text-display font-semibold text-zinc-900 [text-wrap:balance]">La escala vigente, en la web de tu estudio</h1>
        <p className="mt-5 max-w-xl text-lg text-zinc-600">Gratis. Se actualiza sola cuando sale la paritaria.</p>
        <Generador convenios={CONVENIOS.map((c) => ({ id: c.id, nombre: `${c.nombre} (${c.cct})` }))} />
      </div>
    </main>
  );
}
