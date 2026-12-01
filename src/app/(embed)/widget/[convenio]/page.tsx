import { notFound } from "next/navigation";
import { CONVENIOS, escala, mesPorDefecto, type Escala } from "@/lib/contadores/escalas";
import { diaAR } from "@/lib/hora-argentina";
import { WidgetEscala } from "./WidgetEscala";

export const revalidate = 86400;
export const dynamicParams = false;

export function generateStaticParams() {
  return CONVENIOS.map((c) => ({ convenio: c.id }));
}

export default async function Widget({ params }: { params: Promise<{ convenio: string }> }) {
  const { convenio } = await params;
  const f = CONVENIOS.find((c) => c.id === convenio);
  if (!f) notFound();
  const hoy = diaAR().slice(0, 7);
  const mes = mesPorDefecto(f, hoy);
  const filas = f.categorias
    .map((c) => escala({ convenio: f.id, categoria: c.id, mes }, hoy))
    .filter((r): r is { ok: true; escala: Escala } => r.ok)
    .map((r) => r.escala);
  return <WidgetEscala nombre={f.nombre} cct={f.cct} pagina={f.pagina} filas={filas} />;
}
