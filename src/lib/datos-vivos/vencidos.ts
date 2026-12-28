import type { Hallazgo } from "../datos-vivos";
import { armarFrescura, type FilaFrescura } from "./frescura-panel";

const DIAS_SIN_CORRIDA = 3;

// Lo que el cron no puede comparar solo: circulares de gremios, resoluciones, topes. El semáforo de datos-vivos
// las avisa en un issue de GitHub, y con eso no alcanzó: la escala de UOCRA estuvo 23 días vencida con el issue
// abierto. Por eso también van al mail.
export function hallazgosDelSemaforo(filas: readonly FilaFrescura[], hoy: string): Hallazgo[] {
  if (!filas.length) return [];
  const salida: Hallazgo[] = [];
  const ultima = filas.reduce((max, f) => (f.vistoEl > max ? f.vistoEl : max), "").slice(0, 10);
  const sinCorrer = Math.round((Date.parse(hoy) - Date.parse(ultima)) / 86_400_000);
  if (sinCorrer > DIAS_SIN_CORRIDA) {
    salida.push({
      dato: "Motor de datos vivos",
      severidad: "accion",
      sirve: `última corrida: ${ultima}`,
      fuente: "tiene que correr todos los días a las 18:30",
      detalle: `Hace ${sinCorrer} días que nadie carga los datos nuevos ni les pregunta a los gremios.`,
      accion: "Mirar la pestaña Actions del repositorio: suele ser la facturación o un chequeo en rojo.",
    });
  }
  for (const d of armarFrescura(filas, hoy)) {
    if (d.estado !== "atrasado") continue;
    salida.push({
      dato: d.campo,
      severidad: "accion",
      sirve: d.valorActual,
      fuente: d.venceTexto,
      detalle: `Vencido desde el ${d.vence}.`,
      accion: d.accion,
    });
  }
  return salida;
}
