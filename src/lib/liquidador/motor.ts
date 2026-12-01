// Motor del liquidador mensual de casas particulares. Funciones puras: lo usan la página, el PDF, el mail
// del cron y scripts/check_liquidador_casas.ts. Ningún importe se escribe acá: la escala sale de
// src/data/casas-particulares.ts, los aportes de src/data/aportes-casas-particulares.ts y el despido de
// src/lib/despido-casas-particulares.ts, los mismos datos de las calculadoras gratis.

import {
  ANTIGUEDAD,
  ESCALAS_POR_MES,
  VACACIONES_PROPORCIONAL,
  maxAniosAntiguedad,
} from "@/data/casas-particulares";
import { VIGENCIA_APORTES, type CondicionTrabajador } from "@/data/aportes-casas-particulares";
import { VENCIMIENTO_APORTES } from "@/data/liquidador-casas";
import { calcularCasasParticulares, diasDeVacaciones, type Modalidad } from "@/lib/casas-particulares";
import { calcularAportes } from "@/lib/aportes-casas-particulares";
import { calcularDespidoCasas } from "@/lib/despido-casas-particulares";
import { primerHabilDesde } from "@/lib/feriados";

export type Empleada = {
  nombre: string;
  categoriaId: string;
  modalidad: Modalidad;
  horasSemanales: number;
  zonaDesfavorable: boolean;
  condicion: CondicionTrabajador;
  /** YYYY-MM-DD */
  fechaIngreso: string;
  /** Sueldo mensual acordado, si es mayor que el mínimo. La escala manda cuando lo supera. */
  sueldoPactado?: number | null;
};

export type Concepto = { concepto: string; detalle: string; importe: number };

export type ReciboMes = {
  periodo: string;
  periodoTexto: string;
  categoria: string;
  modalidadTexto: string;
  horasMensuales: number;
  valorHora: number;
  minimoMensual: number;
  jornadaCompleta: boolean;
  aniosAntiguedad: number;
  conceptos: Concepto[];
  total: number;
  /** Bruto del mes sin aguinaldo ni proporcional: es la base del SAC y del aviso de despido. */
  sueldoMesCompleto: number;
  sac: { importe: number; semestre: string; mejorRemuneracion: number; dias: number; diasSemestre: number } | null;
  vacaciones: { dias: number; proporcional: boolean } | null;
  aportes: {
    total: number;
    obraSocial: number | null;
    sipa: number | null;
    art: number;
    rango: string;
    vence: string;
    venceTexto: string;
    tablaDe: string;
    faltaParaObraSocial: number;
    faltaParaJubilacion: number;
  };
  escala: { mes: string; anexo: string; ultimaPublicada: boolean; norma: string };
  avisos: string[];
};

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS_SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const r2 = (n: number) => Math.round(n * 100) / 100;

export const PERIODO = /^\d{4}-(0[1-9]|1[0-2])$/;
export const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function periodoTexto(periodo: string): string {
  const [a, m] = periodo.split("-").map(Number);
  return `${MESES[m - 1]} de ${a}`;
}

export function sumarMeses(periodo: string, n: number): string {
  const [a, m] = periodo.split("-").map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

export function diasDelMes(periodo: string): number {
  const [a, m] = periodo.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
}

const aUTC = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const diasEntre = (desde: string, hasta: string) => Math.round((aUTC(hasta) - aUTC(desde)) / 86_400_000) + 1;

/** Años completos entre dos fechas ISO. */
export function aniosCompletos(desde: string, hasta: string): number {
  const [ay, am, ad] = desde.split("-").map(Number);
  const [by, bm, bd] = hasta.split("-").map(Number);
  let a = by - ay;
  if (bm < am || (bm === am && bd < ad)) a -= 1;
  return Math.max(0, a);
}

/** El primer mes con escala cargada. Antes de esto el liquidador no liquida: no inventa una escala. */
export const PRIMER_PERIODO = ESCALAS_POR_MES[0].id;

/**
 * La escala que rige para un período: la del propio mes si está publicada y, si no, la última publicada
 * (la escala vieja sigue rigiendo hasta que la CNTCP fije una nueva). Null antes del primer mes cargado.
 * No usa `escalaDe`, que ante un mes desconocido vuelve al PRIMERO de la serie.
 */
export function escalaPara(periodo: string): { mes: (typeof ESCALAS_POR_MES)[number]; ultimaPublicada: boolean } | null {
  const empezados = ESCALAS_POR_MES.filter((m) => m.id <= periodo);
  const mes = empezados.at(-1);
  if (!mes) return null;
  return { mes, ultimaPublicada: mes.id !== periodo };
}

/**
 * Período que conviene liquidar gratis al darse de alta: hasta el día 10 todavía se está pagando el mes
 * anterior (el sueldo vence a los cuatro días hábiles y los aportes el 10); después, el mes en curso.
 */
export function periodoInicial(hoyISO: string, fechaIngreso?: string): string {
  const actual = hoyISO.slice(0, 7);
  const dia = Number(hoyISO.slice(8, 10));
  let p = dia <= VENCIMIENTO_APORTES.dia ? sumarMeses(actual, -1) : actual;
  if (fechaIngreso && p < fechaIngreso.slice(0, 7)) p = fechaIngreso.slice(0, 7);
  if (p < PRIMER_PERIODO) p = PRIMER_PERIODO;
  return p;
}

/** Día de vencimiento de los aportes de un período: el 10 del mes siguiente, o el primer hábil después. */
export function vencimientoAportes(periodo: string): { iso: string; texto: string } {
  const sig = sumarMeses(periodo, 1);
  const [a, m] = sig.split("-").map(Number);
  const d = primerHabilDesde(new Date(Date.UTC(a, m - 1, VENCIMIENTO_APORTES.dia)), false);
  const iso = d.toISOString().slice(0, 10);
  return { iso, texto: `${DIAS_SEMANA[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}` };
}

type Base = { basico: number; pactado: boolean; adicional: number; anios: number; valorHora: number; minimoMensual: number; horasMensuales: number; jornadaCompleta: boolean; categoria: string };

/** Sueldo de un mes COMPLETO con la escala que rige ese período. */
function baseDelMes(e: Empleada, periodo: string): Base | null {
  const esc = escalaPara(periodo);
  if (!esc) return null;
  const r = calcularCasasParticulares({
    categoriaId: e.categoriaId,
    modalidad: e.modalidad,
    horasSemanales: e.horasSemanales,
    zonaDesfavorable: e.zonaDesfavorable,
    horasExtrasComunes: 0,
    horasExtrasFinDeSemana: 0,
    mesId: esc.mes.id,
    aniosAntiguedad: 0,
  });
  if (!r) return null;
  const pactado = e.sueldoPactado && e.sueldoPactado > r.basico ? r2(e.sueldoPactado) : null;
  // El tope de antigüedad depende del período liquidado, no del mes de la escala: en septiembre de 2027,
  // con la escala de diciembre de 2026 todavía vigente, ya se computan siete años.
  const finMes = `${periodo}-${String(diasDelMes(periodo)).padStart(2, "0")}`;
  const anios = Math.min(aniosCompletos(e.fechaIngreso, finMes), maxAniosAntiguedad(periodo));
  const basico = pactado ?? r.basico;
  const adicional = r2((basico * anios * ANTIGUEDAD.porcentajePorAnio) / 100);
  return {
    basico,
    pactado: pactado !== null,
    adicional,
    anios,
    valorHora: r.valorHora,
    minimoMensual: r.minimoMensual,
    horasMensuales: r.horasMensuales,
    jornadaCompleta: r.jornadaCompleta,
    categoria: r.categoria.nombre,
  };
}

export function sueldoMesCompleto(e: Empleada, periodo: string): number | null {
  const b = baseDelMes(e, periodo);
  return b ? r2(b.basico + b.adicional) : null;
}

/** SAC del art. 26: 50% de la mayor remuneración del semestre, proporcional a los días trabajados en él. */
export function aguinaldo(e: Empleada, periodo: string, egresoISO?: string): ReciboMes["sac"] {
  const [a, m] = periodo.split("-").map(Number);
  const primero = m <= 6;
  const inicio = `${a}-${primero ? "01-01" : "07-01"}`;
  const fin = egresoISO ?? `${a}-${primero ? "06-30" : "12-31"}`;
  const finSemestre = `${a}-${primero ? "06-30" : "12-31"}`;
  const desde = e.fechaIngreso > inicio ? e.fechaIngreso : inicio;
  if (desde > fin) return null;
  let mejor = 0;
  for (let p = desde.slice(0, 7); p <= fin.slice(0, 7); p = sumarMeses(p, 1)) {
    const s = sueldoMesCompleto(e, p);
    if (s !== null && s > mejor) mejor = s;
  }
  if (mejor === 0) return null;
  const dias = diasEntre(desde, fin);
  const diasSemestre = diasEntre(inicio, finSemestre);
  return {
    importe: r2(((mejor / 2) * dias) / diasSemestre),
    semestre: `${primero ? "primer" : "segundo"} semestre de ${a}`,
    mejorRemuneracion: mejor,
    dias,
    diasSemestre,
  };
}

/** Días de vacaciones del año del período (art. 29, antigüedad al 31/12; art. 30 si no llega a 6 meses). */
export function vacacionesDelAnio(e: Empleada, anio: number): { dias: number; proporcional: boolean } | null {
  const fin = `${anio}-12-31`;
  if (e.fechaIngreso > fin) return null;
  const desde = e.fechaIngreso > `${anio}-01-01` ? e.fechaIngreso : `${anio}-01-01`;
  const conSeisMeses = e.fechaIngreso <= `${anio}-06-30`;
  if (!conSeisMeses) {
    // Art. 30: un día cada veinte de trabajo efectivo. Sin registro de días trabajados se toman los corridos
    // hasta fin de año como tope, y el recibo lo dice.
    const dias = Math.floor(diasEntre(desde, fin) / VACACIONES_PROPORCIONAL.diasTrabajadosPorDiaDeDescanso);
    return { dias, proporcional: true };
  }
  return { dias: diasDeVacaciones(aniosCompletos(e.fechaIngreso, fin)), proporcional: false };
}

const MODALIDAD_TEXTO: Record<Modalidad, string> = { "con-retiro": "Con retiro", "sin-retiro": "Sin retiro" };

const pesos = (n: number) => `$${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function liquidarMes(e: Empleada, periodo: string): ReciboMes | null {
  if (!PERIODO.test(periodo) || !FECHA.test(e.fechaIngreso)) return null;
  if (periodo < e.fechaIngreso.slice(0, 7)) return null;
  const esc = escalaPara(periodo);
  const b = baseDelMes(e, periodo);
  if (!esc || !b) return null;

  const conceptos: Concepto[] = [];
  const avisos: string[] = [];
  const completo = r2(b.basico + b.adicional);

  // Mes de ingreso: se paga la parte del mes desde el primer día de trabajo.
  let factor = 1;
  if (e.fechaIngreso.slice(0, 7) === periodo && e.fechaIngreso.slice(8, 10) !== "01") {
    const dm = diasDelMes(periodo);
    const trabajados = dm - Number(e.fechaIngreso.slice(8, 10)) + 1;
    factor = trabajados / dm;
    avisos.push(`Entró el ${Number(e.fechaIngreso.slice(8, 10))} de ${MESES[Number(periodo.slice(5, 7)) - 1]}: se liquidan ${trabajados} de ${dm} días del mes.`);
  }

  const basicoDetalle = b.pactado
    ? `Sueldo acordado (mayor que el mínimo de ${pesos(b.jornadaCompleta ? Math.max(b.minimoMensual, r2(b.valorHora * b.horasMensuales)) : r2(b.valorHora * b.horasMensuales))})`
    : b.jornadaCompleta && b.basico === b.minimoMensual
    ? "Mínimo mensual de la categoría (jornada completa)"
    : `${b.horasMensuales.toLocaleString("es-AR")} horas al mes × ${pesos(b.valorHora)}`;
  conceptos.push({ concepto: "Sueldo básico", detalle: factor < 1 ? `${basicoDetalle}, proporcional` : basicoDetalle, importe: r2(b.basico * factor) });
  if (b.adicional > 0) {
    conceptos.push({
      concepto: "Adicional por antigüedad",
      detalle: `${b.anios} ${b.anios === 1 ? "año" : "años"} × ${ANTIGUEDAD.porcentajePorAnio}% (${ANTIGUEDAD.articulo})`,
      importe: r2(b.adicional * factor),
    });
  }

  const [anio, mes] = periodo.split("-").map(Number);
  const sac = mes === 6 || mes === 12 ? aguinaldo(e, periodo) : null;
  if (sac) {
    conceptos.push({
      concepto: "Aguinaldo (SAC)",
      detalle: `${sac.semestre}: 50% de ${pesos(sac.mejorRemuneracion)}${sac.dias < sac.diasSemestre ? `, ${sac.dias} de ${sac.diasSemestre} días` : ""}`,
      importe: sac.importe,
    });
  }

  const vacaciones = mes >= 10 ? vacacionesDelAnio(e, anio) : null;
  if (vacaciones && vacaciones.dias > 0) {
    avisos.push(
      vacaciones.proporcional
        ? `Vacaciones: por no llegar a 6 meses le corresponde un día cada 20 trabajados (art. 30 de la Ley 26.844): hasta ${vacaciones.dias} días este año.`
        : `Vacaciones: este año le corresponden ${vacaciones.dias} días corridos (art. 29 de la Ley 26.844, antigüedad al 31 de diciembre).`,
    );
  }

  const ap = calcularAportes({ horasSemanales: e.horasSemanales, condicion: e.condicion, cantidadTrabajadores: 1 });
  const vence = vencimientoAportes(periodo);

  if (esc.ultimaPublicada) {
    avisos.push(`Para ${periodoTexto(periodo)} todavía no hay escala nueva: rige la última publicada (${esc.mes.etiqueta}). Si la Comisión fija una retroactiva, te mandamos la diferencia.`);
  }
  if (ap.faltaParaObraSocial > 0) {
    avisos.push(`Con menos de 16 horas semanales el aporte no alcanza para la obra social: faltan ${pesos(ap.faltaParaObraSocial)} por mes, que puede completar la trabajadora.`);
  }

  const total = r2(conceptos.reduce((s, c) => s + c.importe, 0));
  return {
    periodo,
    periodoTexto: periodoTexto(periodo),
    categoria: b.categoria,
    modalidadTexto: MODALIDAD_TEXTO[e.modalidad],
    horasMensuales: b.horasMensuales,
    valorHora: b.valorHora,
    minimoMensual: b.minimoMensual,
    jornadaCompleta: b.jornadaCompleta,
    aniosAntiguedad: b.anios,
    conceptos,
    total,
    sueldoMesCompleto: completo,
    sac,
    vacaciones,
    aportes: {
      total: ap.totalPorTrabajador,
      obraSocial: ap.fila.obraSocial,
      sipa: ap.fila.sipa,
      art: ap.fila.art,
      rango: ap.rangoEtiqueta,
      vence: vence.iso,
      venceTexto: vence.texto,
      tablaDe: VIGENCIA_APORTES.mesVigente,
      faltaParaObraSocial: ap.faltaParaObraSocial,
      faltaParaJubilacion: ap.faltaParaJubilacion,
    },
    escala: {
      mes: esc.mes.etiqueta,
      anexo: esc.mes.anexo,
      ultimaPublicada: esc.ultimaPublicada,
      norma: "Resolución CNTCP 6/2026 (rectificada por la 7/2026)",
    },
    avisos,
  };
}

export type MotivoEgreso = "despido" | "renuncia" | "mutuo-acuerdo";

export type LiquidacionFinal = {
  egreso: string;
  motivo: MotivoEgreso;
  sueldoBase: number;
  conceptos: Concepto[];
  total: number;
  avisos: string[];
};

/**
 * Liquidación final. El despido sin causa sale del motor de /despido-empleada-domestica. Renuncia y mutuo
 * acuerdo cobran lo devengado: días del mes, SAC proporcional y vacaciones no gozadas, sin preaviso ni
 * indemnización. Las vacaciones se cuentan sobre el año del egreso (un día cada 20 corridos, con el tope de
 * los días del art. 29), no sobre toda la relación.
 */
export function liquidacionFinal(e: Empleada, egresoISO: string, motivo: MotivoEgreso): LiquidacionFinal | null {
  if (!FECHA.test(egresoISO) || egresoISO < e.fechaIngreso) return null;
  const periodo = egresoISO.slice(0, 7);
  const sueldo = sueldoMesCompleto(e, periodo);
  if (sueldo === null) return null;
  const d = calcularDespidoCasas({ sueldoMensual: sueldo, ingresoISO: e.fechaIngreso, egresoISO, modalidad: e.modalidad });

  const anio = Number(egresoISO.slice(0, 4));
  const desdeAnio = e.fechaIngreso > `${anio}-01-01` ? e.fechaIngreso : `${anio}-01-01`;
  const tope = vacacionesDelAnio(e, anio)?.dias ?? 0;
  const diasVac = Math.min(Math.floor(diasEntre(desdeAnio, egresoISO) / VACACIONES_PROPORCIONAL.diasTrabajadosPorDiaDeDescanso), tope || Infinity);
  const vacImporte = r2(diasVac * d.valorDia);
  const sac = aguinaldo(e, periodo, egresoISO);

  const conceptos: Concepto[] = [
    { concepto: "Días trabajados del mes", detalle: `${d.diasDelMes} días × ${pesos(d.valorDia)}`, importe: d.sueldoDelMes },
  ];
  if (sac) conceptos.push({ concepto: "Aguinaldo proporcional", detalle: `${sac.dias} de ${sac.diasSemestre} días del ${sac.semestre}`, importe: sac.importe });
  if (diasVac > 0) conceptos.push({ concepto: "Vacaciones no gozadas", detalle: `${diasVac} días × ${pesos(d.valorDia)}`, importe: vacImporte });

  const avisos: string[] = [];
  if (motivo === "despido") {
    if (d.preaviso.corresponde) conceptos.push({ concepto: "Preaviso", detalle: `${d.preaviso.dias} días`, importe: d.preaviso.importe });
    if (d.integracionMes.corresponde) conceptos.push({ concepto: "Integración del mes", detalle: `${d.integracionMes.dias} días`, importe: d.integracionMes.importe });
    if (d.antiguedad.corresponde) conceptos.push({ concepto: "Indemnización por antigüedad", detalle: `${d.antiguedad.meses} ${d.antiguedad.meses === 1 ? "sueldo" : "sueldos"} (art. 48)`, importe: d.antiguedad.importe });
    if (d.dentroDePrueba) avisos.push("La relación terminó dentro del período de prueba: no corresponden preaviso ni indemnización.");
    avisos.push("La base de la indemnización es la mejor remuneración mensual, normal y habitual del último año.");
  } else {
    avisos.push(motivo === "renuncia"
      ? "Con renuncia no corresponden preaviso ni indemnización: se paga lo devengado."
      : "Con mutuo acuerdo se paga lo devengado; una gratificación por el acuerdo, si la pactan, va aparte.");
  }
  return {
    egreso: egresoISO,
    motivo,
    sueldoBase: sueldo,
    conceptos,
    total: r2(conceptos.reduce((s, c) => s + c.importe, 0)),
    avisos,
  };
}
