import "server-only";
import { servicio } from "@/lib/supabase/servicio";

export type Tomada = { provincia: string; nombre: string; matricula: string; colegio: string };

export type Panorama = {
  tomadas: Tomada[];
  demanda: Record<string, number>;
  visitasDespido: number | null;
};

const RUTAS_DESPIDO = [
  "/indemnizacion",
  "/despido-de-delegado-gremial",
  "/despido-trabajador-rural",
  "/despido-plazo-fijo",
  "/despido-empleada-domestica",
  "/periodo-de-prueba",
  "/renuncia",
];

// Se arma una vez por día (ISR): si la base no responde en el build, la página sale igual sin los
// números en vez de romper el deploy.
export async function panorama(): Promise<Panorama> {
  try {
    const db = servicio();
    const desde = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const [t, d, v] = await Promise.all([
      db.rpc("ca_abogados_provincias"),
      db.rpc("ca_abogados_demanda"),
      db.from("ca_vistas").select("id", { count: "exact", head: true }).eq("sitio", "ar").in("path", RUTAS_DESPIDO).gt("ts", desde),
    ]);
    const demanda: Record<string, number> = {};
    for (const f of (d.data ?? []) as { provincia: string; pedidos: number }[]) demanda[f.provincia] = Number(f.pedidos);
    return { tomadas: (t.data ?? []) as Tomada[], demanda, visitasDespido: v.error ? null : (v.count ?? null) };
  } catch {
    return { tomadas: [], demanda: {}, visitasDespido: null };
  }
}
