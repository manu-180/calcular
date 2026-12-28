import type { CodigoMercado } from "../src/motor/tipos";
import { hoyEn, sumarDias } from "../src/motor/vigencia";
import { registro } from "../src/paises";

// Un check de flujo necesita una calculadora publicada para probar, y el 1/1 vencen los valores del
// año de México y Colombia hasta que se cargan los nuevos. Sin esto el check se rompe ese día, y con él
// la puerta de datos-vivos: calcular.ar dejaría de actualizarse por un dato de otro país.
// Con los datos al día no cambia nada; vencidos, prueba con el último día en que estaban vigentes.
export function usarUltimoDiaConDatos(necesarias: readonly (readonly [CodigoMercado, string])[]): void {
  const mercado = registro.pais(necesarias[0][0])!.mercado;
  const hoy = hoyEn(mercado);
  for (let i = 0; i <= 366; i++) {
    const dia = sumarDias(hoy, -i);
    if (!necesarias.every(([m, slug]) => registro.publicabilidad(m, slug, dia, "produccion").publicable)) continue;
    if (i > 0) {
      process.env.CALCULAR_HOY = dia;
      console.log(`AVISO: hoy faltan valores vigentes de ${necesarias.map((x) => x.join("/")).join(", ")}; se prueba con el ${dia}`);
    }
    return;
  }
  throw new Error("ningún día del último año tiene publicadas todas las calculadoras que el check necesita");
}
