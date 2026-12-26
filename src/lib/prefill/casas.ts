import type { Prefill } from "./tipos";
import { booleano, escribir, numero, objeto, opcion } from "./_campos";
import { ESCALAS_POR_MES, JORNADA, escalaDe, etiquetaMesCasas, mesesLiquidables } from "@/data/casas-particulares";
import { mesSiguiente, periodoActualAR } from "@/lib/hoy";
import type { Modalidad } from "@/lib/casas-particulares";

export type Datos = {
  /** Mes de la escala (`2026-10`): la calculadora liquida el vigente y la planilla sale en ese mismo mes. */
  mesId: string;
  categoriaId: string;
  modalidad: Modalidad;
  horasSemanales: number;
  zonaDesfavorable: boolean;
  extrasComunes: number;
  extrasFinDeSemana: number;
  /** Años completos de antigüedad que cargó la persona (la planilla y el motor aplican el tope del mes). */
  aniosAntiguedad: number;
};

// Espejo de CELDAS y MODALIDADES de scripts/gen_planilla_casas.ts (ver el porqué en ./comercio.ts).
// La condición de la trabajadora para ARCA no se escribe: la calculadora no la pregunta y la
// planilla ya trae «Mayor de 18 años», que es lo que asume la calculadora de aportes.
export const HOJA = "Liquidador";
export const CELDAS = {
  mes: "B5",
  categoria: "B6",
  modalidad: "B7",
  horasSemanales: "B8",
  zona: "B9",
  antiguedad: "B10",
  extrasComunes: "B11",
  extrasFinde: "B12",
  total: "B24",
  arcaTotal: "B29",
  costoTotal: "B33",
} as const;
export const MODALIDAD_EN_PLANILLA: Record<Modalidad, string> = {
  "con-retiro": "Con retiro",
  "sin-retiro": "Sin retiro",
};
// Rango de la validación de las celdas de horas extras en la planilla.
export const EXTRAS_MAX = 200;
// Rango de la validación de la celda de antigüedad en la planilla.
export const ANTIGUEDAD_MAX = 60;

const CATEGORIAS = escalaDe(ESCALAS_POR_MES[0].id).map((c) => c.id);
const MODALIDADES = ["con-retiro", "sin-retiro"] as const;

export const prefill: Prefill<Datos> = {
  validar(raw) {
    const o = objeto(raw);
    if (!o) return null;
    const mesId = opcion(o, "mesId", mesesLiquidables(mesSiguiente(periodoActualAR())).map((m) => m.id));
    const categoriaId = opcion(o, "categoriaId", CATEGORIAS);
    const modalidad = opcion(o, "modalidad", MODALIDADES);
    const horasSemanales = numero(o, "horasSemanales", 0, JORNADA.horasSemanales);
    const zonaDesfavorable = booleano(o, "zonaDesfavorable");
    const extrasComunes = numero(o, "extrasComunes", 0, EXTRAS_MAX);
    const extrasFinDeSemana = numero(o, "extrasFinDeSemana", 0, EXTRAS_MAX);
    // Las compras guardadas antes del 24/10/2026 no traen el campo: valen como 0 años.
    const aniosAntiguedad = Object.prototype.hasOwnProperty.call(o, "aniosAntiguedad") ? numero(o, "aniosAntiguedad", 0, ANTIGUEDAD_MAX, { entero: true }) : 0;
    if (
      mesId === null ||
      categoriaId === null ||
      modalidad === null ||
      horasSemanales === null ||
      zonaDesfavorable === null ||
      extrasComunes === null ||
      extrasFinDeSemana === null ||
      aniosAntiguedad === null
    )
      return null;
    // Caseros con retiro no existe en la escala oficial: la planilla daría cero con un aviso.
    const fila = escalaDe(mesId).find((c) => c.id === categoriaId)!;
    if ((modalidad === "con-retiro" ? fila.horaConRetiro : fila.horaSinRetiro) === null) return null;
    return { mesId, categoriaId, modalidad, horasSemanales, zonaDesfavorable, extrasComunes, extrasFinDeSemana, aniosAntiguedad };
  },
  aplicar(wb, d) {
    escribir(wb, HOJA, {
      [CELDAS.mes]: etiquetaMesCasas(d.mesId),
      [CELDAS.categoria]: escalaDe(d.mesId).find((c) => c.id === d.categoriaId)!.nombre,
      [CELDAS.modalidad]: MODALIDAD_EN_PLANILLA[d.modalidad],
      [CELDAS.horasSemanales]: d.horasSemanales,
      [CELDAS.zona]: d.zonaDesfavorable ? "Sí" : "No",
      [CELDAS.antiguedad]: d.aniosAntiguedad,
      [CELDAS.extrasComunes]: d.extrasComunes,
      [CELDAS.extrasFinde]: d.extrasFinDeSemana,
    });
  },
};
