import "server-only";
import { servicio } from "@/lib/supabase/servicio";

export type EstadoFuente = "activa" | "construyendo" | "espera_alta";

export type FuenteIngreso = {
  slug: string;
  nombre: string;
  detalle: string;
  modelo: "unica" | "recurrente" | "por_vista";
  estado: EstadoFuente;
  falta: string | null;
  conEmbudo: boolean;
  ars: number;
  usd: number;
  ventas: number;
  arsAnterior: number;
  arsMesAnterior: number;
  vio: number;
  toco: number;
  recurrente: { activos: number; altas: number; bajas: number; mrrArs: number; mrrUsd: number } | null;
};

export type IngresosMes = {
  mes: string;
  corteAnterior: string;
  fuentes: FuenteIngreso[];
};

// La misma función que lee «Ingresos» del Centro de Comando (libre_albedrio/dashboard): el desglose por
// fuente se arma una sola vez, en supabase/migrations/20261201150000_ca_panel_ingresos.sql. Si falla, el
// panel sale igual sin esta sección.
export async function cargarIngresos(): Promise<IngresosMes | null> {
  try {
    const { data, error } = await servicio().rpc("ca_panel_ingresos", { p_mes: null }).abortSignal(AbortSignal.timeout(10_000));
    if (error || !data) {
      if (error && error.code !== "PGRST202") console.error("[panel] ca_panel_ingresos falló", error.code, error.message);
      return null;
    }
    const d = data as IngresosMes;
    return {
      mes: d.mes,
      corteAnterior: d.corteAnterior,
      fuentes: d.fuentes.map((f) => ({
        ...f,
        ars: Number(f.ars),
        usd: Number(f.usd),
        arsAnterior: Number(f.arsAnterior),
        arsMesAnterior: Number(f.arsMesAnterior),
        recurrente: f.recurrente ? { ...f.recurrente, mrrArs: Number(f.recurrente.mrrArs), mrrUsd: Number(f.recurrente.mrrUsd) } : null,
      })),
    };
  } catch (e) {
    console.error("[panel] ca_panel_ingresos se cortó", e);
    return null;
  }
}
