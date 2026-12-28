import { APORTES } from "@/data/sueldo";

/** Sale de la ley y no de la costumbre: el art. 169 de la LCT remite al 155, que divide el sueldo por 25. */
export const DIVISOR_FERIADO = 25;

const APORTES_DE_LEY = APORTES.jubilacion + APORTES.obraSocial + APORTES.pami;

export type FormaDePago = "mes" | "dia" | "hora";

export type ResultadoFeriado = {
  /** Lo que vale un día de trabajo. */
  valorDia: number;
  /** Lo que se cobra por haberlos trabajado. Con sueldo mensual, lo que se suma al sueldo. */
  aCobrar: number;
  enMano: number;
  /** Lo que se cobra sin trabajarlos. Con sueldo mensual es cero porque ya está adentro del sueldo. */
  sinTrabajar: number;
};

export function calcularFeriado(p: {
  forma: FormaDePago;
  monto: number;
  feriados: number;
  horasPorDia?: number;
}): ResultadoFeriado {
  const porMes = p.forma === "mes";
  const valorDia = porMes ? p.monto / DIVISOR_FERIADO : p.forma === "dia" ? p.monto : p.monto * (p.horasPorDia ?? 0);
  const unaVez = valorDia * p.feriados;
  const aCobrar = porMes ? unaVez : unaVez * 2;
  return { valorDia, aCobrar, enMano: aCobrar * (1 - APORTES_DE_LEY), sinTrabajar: porMes ? 0 : unaVez };
}
