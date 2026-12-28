import "server-only";
import { claveServicio } from "@/lib/supabase/servicio";

/** «…todavía no publicó la circular siguiente (comprobado 2026-12-14: 9 PDF…)» → "2026-12-14". */
export function fechaComprobada(esperandoFuente: string | null | undefined): string | null {
  return /\(comprobado (\d{4}-\d{2}-\d{2})/.exec(esperandoFuente ?? "")?.[1] ?? null;
}

// El día en que datos-vivos miró la fuente por última vez y el dato nuevo todavía no estaba. Sale de
// ca_frescura porque la fecha escrita en src/data envejece sola. Va con `next.revalidate` y no con
// servicio(): ese cliente usa no-store y volvería dinámicas a páginas que son estáticas.
export async function comprobadoEnFuente(clave: string, respaldo: string): Promise<string> {
  const url = process.env.SUPABASE_URL;
  const llave = claveServicio();
  if (!url || !llave) return respaldo;
  try {
    const r = await fetch(`${url}/rest/v1/ca_frescura?clave=eq.${encodeURIComponent(clave)}&select=esperando_fuente`, {
      headers: { apikey: llave, Authorization: `Bearer ${llave}` },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return respaldo;
    const [fila] = (await r.json()) as { esperando_fuente: string | null }[];
    const fecha = fechaComprobada(fila?.esperando_fuente);
    return fecha && fecha > respaldo ? fecha : respaldo;
  } catch {
    return respaldo;
  }
}
