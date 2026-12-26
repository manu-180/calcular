// Cuánto sube el monotributo en la próxima actualización, con la misma cuenta que hace ARCA.
//
// Ley 24.977, Anexo, art. 52: los topes, los alquileres y las cuotas se actualizan dos veces por año con
// el IPC del semestre calendario que terminó. La suba de agosto de 2026 fue de 16,846 %, igual al
// centavo que el IPC de junio sobre el de diciembre: check_monotributo la rehace con la tabla anterior.
import {
  CATEGORIAS,
  siguienteActualizacion,
  ventanaRecategorizacion,
  type Categoria,
} from "@/data/monotributo";
import { ESCALA_ANTERIOR, ESCALA_PROXIMA, ESCALA_VIGENTE } from "@/data/monotributo-escala";
import {
  ULTIMO_PERIODO,
  indiceDe,
  nombreMes,
  nombrePeriodo,
  sumarMeses,
  variacionMensual,
  type Periodo,
} from "@/lib/inflacion";
import { diaAR } from "@/lib/hora-argentina";
import { mediodiaDeHoy } from "@/lib/hoy";
import { moverEscala, type DatosDelTramite, type EstadoEscala } from "@/lib/monotributo-tramite";

/** Con menos meses de inflación publicados, proyectar la suba dice poco: se muestra la que ya rige. */
const MESES_PARA_PROYECTAR = 3;

export type Semestre = {
  /** El mes desde el que se mide: junio o diciembre. */
  base: Periodo;
  /** Los seis meses que cuentan, con su inflación en % o null si el INDEC todavía no la publicó. */
  meses: { periodo: Periodo; variacion: number | null }[];
  publicados: number;
  /** 1,0976 = 9,76 % que ya no se mueve: la inflación publicada. */
  piso: number;
  /** El piso más los meses que faltan, repitiendo la última inflación mensual. Con los seis publicados es exacto. */
  coeficiente: number;
  /** El piso más los meses que faltan con un punto más que la última. */
  techo: number;
};

export function semestreDe(rigeDesde: string): Semestre {
  const base = sumarMeses(rigeDesde.slice(0, 7), -8);
  const meses = Array.from({ length: 6 }, (_, i) => {
    const periodo = sumarMeses(base, i + 1);
    return { periodo, variacion: variacionMensual(periodo) };
  });
  const conDato = meses.filter((m) => m.variacion !== null);
  const inicial = indiceDe(base);
  const final = conDato.length ? indiceDe(conDato[conDato.length - 1].periodo) : null;
  const piso = inicial !== null && final !== null ? final / inicial : 1;
  const faltan = 6 - conDato.length;
  const ultima = (variacionMensual(ULTIMO_PERIODO) ?? 0) / 100;
  return {
    base,
    meses,
    publicados: conDato.length,
    piso,
    coeficiente: piso * (1 + ultima) ** faltan,
    techo: piso * (1 + ultima + 0.01) ** faltan,
  };
}

export type Aumento = {
  estado: EstadoEscala;
  /** "2027-02-01" */
  rigeDesde: string;
  antes: readonly Categoria[];
  despues: readonly Categoria[];
  /** 1,1143 = sube 11,43 %. */
  coeficiente: number;
  semestre: Semestre;
};

/** El importe más grande de la tabla es el que da el coeficiente con más decimales. */
const cociente = (despues: readonly Categoria[], antes: readonly Categoria[]) =>
  despues[despues.length - 1].ingresosBrutosMax / antes[antes.length - 1].ingresosBrutosMax;

export function proximoAumento(): Aumento {
  const rigeDesde = ESCALA_PROXIMA?.desde ?? siguienteActualizacion(ESCALA_VIGENTE.desde);
  const semestre = semestreDe(rigeDesde);
  if (ESCALA_PROXIMA) {
    const despues = ESCALA_PROXIMA.categorias;
    return { estado: "oficial", rigeDesde, antes: CATEGORIAS, despues, coeficiente: cociente(despues, CATEGORIAS), semestre };
  }
  return {
    estado: semestre.publicados === 6 ? "calculado" : "estimado",
    rigeDesde,
    antes: CATEGORIAS,
    despues: moverEscala(CATEGORIAS, semestre.coeficiente),
    coeficiente: semestre.coeficiente,
    semestre,
  };
}

/** La última suba que ya rige. */
export function ultimoAumento(): Aumento {
  return {
    estado: "vigente",
    rigeDesde: ESCALA_VIGENTE.desde,
    antes: ESCALA_ANTERIOR.categorias,
    despues: CATEGORIAS,
    coeficiente: cociente(CATEGORIAS, ESCALA_ANTERIOR.categorias),
    semestre: semestreDe(ESCALA_VIGENTE.desde),
  };
}

/** La suba que cuenta /monotributo/aumento: la próxima o, si todavía falta mucho, la última. */
export function aumentoDeLaPagina(): Aumento {
  const proximo = proximoAumento();
  return proximo.estado === "estimado" && proximo.semestre.publicados < MESES_PARA_PROYECTAR ? ultimoAumento() : proximo;
}

export type AvisoDeAumento = { mes: string; cuando: string; coeficiente: number; exacto: boolean };

/** Lo que suman las demás páginas de monotributo. null si falta demasiada inflación para decir un número. */
export function avisoDeAumento(): AvisoDeAumento | null {
  const a = proximoAumento();
  if (a.estado === "estimado" && a.semestre.publicados < MESES_PARA_PROYECTAR) return null;
  const periodo = a.rigeDesde.slice(0, 7);
  return { mes: nombreMes(periodo), cuando: nombrePeriodo(periodo), coeficiente: a.coeficiente, exacto: a.estado !== "estimado" };
}

export function datosDelTramite(hoy: Date = mediodiaDeHoy()): DatosDelTramite {
  const v = ventanaRecategorizacion(hoy);
  const rigeDesde = `${v.cierreISO.slice(0, 8)}01`;
  const yaRige = ESCALA_VIGENTE.desde >= rigeDesde;
  const p = proximoAumento();
  const { piso, coeficiente, techo, meses } = p.semestre;
  return {
    estado: yaRige ? "vigente" : p.estado,
    mes: nombreMes(rigeDesde.slice(0, 7)),
    mesDePublicacion: nombreMes(sumarMeses(rigeDesde.slice(0, 7), -1)),
    textoCierre: v.textoCierre,
    dozeMeses: v.dozeMeses,
    periodoCerrado: diaAR(hoy.getTime()) >= `${sumarMeses(rigeDesde.slice(0, 7), -1)}-01`,
    piso: yaRige ? 1 : piso,
    coeficiente: yaRige ? 1 : coeficiente,
    techo: yaRige ? 1 : techo,
    faltan: yaRige || p.estado !== "estimado" ? [] : meses.filter((m) => m.variacion === null).map((m) => nombreMes(m.periodo)),
  };
}
