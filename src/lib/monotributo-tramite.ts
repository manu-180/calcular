// La recategorización con los topes que usa ARCA: los de la tabla nueva, no los de hoy.
// Este módulo viaja al navegador, por eso no importa la serie del IPC: los coeficientes los calcula el
// servidor (lib/monotributo-aumento.ts) y llegan como datos.
import { CATEGORIAS, TOPE_MAXIMO, type Categoria, type EscalaMonotributo } from "@/data/monotributo";
import { ESCALA_PROXIMA } from "@/data/monotributo-escala";
import { categoriaParaFacturacion, cuotaMensual, type Actividad, type Cuota } from "@/lib/monotributo";

export type EstadoEscala =
  /** La tabla de la ventana ya rige. */
  | "vigente"
  /** ARCA la publicó y rige el mes que viene. */
  | "oficial"
  /** Está toda la inflación del semestre, falta que ARCA publique la tabla. */
  | "calculado"
  /** Falta publicar la inflación de algún mes. */
  | "estimado";

export type DatosDelTramite = {
  estado: EstadoEscala;
  /** "febrero" */
  mes: string;
  /** "enero": el mes en que ARCA publica la tabla nueva. */
  mesDePublicacion: string;
  /** "hasta el 5 de febrero de 2027" */
  textoCierre: string;
  /** "enero y diciembre de 2026" */
  dozeMeses: string;
  /** false mientras no terminaron los doce meses que se evalúan. */
  periodoCerrado: boolean;
  /** Cuánto suben los importes de hoy si los meses que faltan dan 0. */
  piso: number;
  /** Si los meses que faltan repiten la última inflación publicada. */
  coeficiente: number;
  /** Si cada mes que falta da un punto más que la última. */
  techo: number;
  /** ["diciembre"]: meses del semestre sin inflación publicada. */
  faltan: string[];
};

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Así actualiza ARCA: cada importe por el mismo coeficiente, a dos decimales, y el total es la suma. */
export function moverEscala(categorias: readonly Categoria[], coeficiente: number): Categoria[] {
  return categorias.map((c) => {
    const por = (n: number) => r2(n * coeficiente);
    const impuestoServicios = por(c.impuestoServicios);
    const impuestoVenta = por(c.impuestoVenta);
    const sipa = por(c.sipa);
    const obraSocial = por(c.obraSocial);
    return {
      cat: c.cat,
      ingresosBrutosMax: por(c.ingresosBrutosMax),
      superficieM2: c.superficieM2,
      energiaKw: c.energiaKw,
      alquileresMax: por(c.alquileresMax),
      precioUnitarioMax: por(c.precioUnitarioMax),
      impuestoServicios,
      impuestoVenta,
      sipa,
      obraSocial,
      totalServicios: r2(impuestoServicios + sipa + obraSocial),
      totalVenta: r2(impuestoVenta + sipa + obraSocial),
    };
  });
}

/** La misma categoría con la tabla que viene. */
export function conAumento(c: Categoria, coeficiente: number): Categoria {
  return ESCALA_PROXIMA?.categorias.find((p) => p.cat === c.cat) ?? moverEscala([c], coeficiente)[0];
}

export type ResultadoTramite =
  | { tipo: "excedido"; tope: number }
  | {
      tipo: "ok";
      hoy: Categoria;
      nueva: Categoria;
      /** El tope que va a tener la categoría en la que está. */
      topeDeLaMisma: number;
      movimiento: "sube" | "baja" | "igual";
      /** La que daría la tabla de hoy. Distinta de `nueva` = los topes nuevos le cambian el resultado. */
      conTopesDeHoy: string;
      cuotaHoy: Cuota;
      cuotaNueva: Cuota;
      cuotaSiNoCambia: Cuota;
      diferencia: number;
      /** Otra categoría que todavía le puede tocar, según la inflación que falta publicar. */
      otraPosible: string | null;
    };

export function compararTramite(
  catActual: string,
  facturacion: number,
  actividad: Actividad,
  dependencia: boolean,
  d: DatosDelTramite,
  proxima: EscalaMonotributo | null = ESCALA_PROXIMA,
): ResultadoTramite | null {
  const hoy = CATEGORIAS.find((c) => c.cat === catActual);
  if (!hoy) return null;
  // Pasar el máximo que rige hoy ya es exclusión (Ley 24.977, Anexo, art. 20): no espera a la tabla nueva.
  const conTopesDeHoy = categoriaParaFacturacion(facturacion);
  if (!conTopesDeHoy) return { tipo: "excedido", tope: TOPE_MAXIMO };

  const tabla = (coeficiente: number) =>
    d.estado === "vigente" ? CATEGORIAS : (proxima?.categorias ?? moverEscala(CATEGORIAS, coeficiente));
  const escala = tabla(d.coeficiente);
  const letraCon = (coeficiente: number) => categoriaParaFacturacion(facturacion, tabla(coeficiente))!.cat;

  const nueva = categoriaParaFacturacion(facturacion, escala)!;
  const misma = escala.find((c) => c.cat === catActual)!;
  const saltos = escala.indexOf(nueva) - escala.indexOf(misma);
  const cuotaHoy = cuotaMensual(hoy, actividad, dependencia);
  const cuotaNueva = cuotaMensual(nueva, actividad, dependencia);

  return {
    tipo: "ok",
    hoy,
    nueva,
    topeDeLaMisma: misma.ingresosBrutosMax,
    movimiento: saltos > 0 ? "sube" : saltos < 0 ? "baja" : "igual",
    conTopesDeHoy: conTopesDeHoy.cat,
    cuotaHoy,
    cuotaNueva,
    cuotaSiNoCambia: cuotaMensual(misma, actividad, dependencia),
    diferencia: cuotaNueva.total - cuotaHoy.total,
    otraPosible: [letraCon(d.piso), letraCon(d.techo)].find((l) => l !== nueva.cat) ?? null,
  };
}
