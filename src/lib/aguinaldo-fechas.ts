import { semestresDe } from "@/data/aguinaldo";
import { esHabil } from "@/lib/feriados";

export type CuotaAguinaldo = {
  anio: number;
  mes: "junio" | "diciembre";
  ordinal: "primera" | "segunda";
  /** "enero a junio" */
  periodo: string;
  vencimientoISO: string;
  /** Los cuatro días hábiles que suma el art. 128 de la LCT. */
  toleranciaISO: string[];
  topeISO: string;
};

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const deISO = (iso: string) => new Date(`${iso}T00:00:00Z`);
const aISO = (d: Date) => d.toISOString().slice(0, 10);

function cuotaDe(anio: number, i: 0 | 1): CuotaAguinaldo {
  const vencimientoISO = i === 0 ? `${anio}-06-30` : `${anio}-12-18`;
  const toleranciaISO: string[] = [];
  const d = deISO(vencimientoISO);
  while (toleranciaISO.length < 4) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (esHabil(d, false)) toleranciaISO.push(aISO(d));
  }
  return {
    anio,
    mes: i === 0 ? "junio" : "diciembre",
    ordinal: i === 0 ? "primera" : "segunda",
    periodo: semestresDe(anio)[i].periodo,
    vencimientoISO,
    toleranciaISO,
    topeISO: toleranciaISO[3],
  };
}

/** La cuota que se está pagando o la próxima: pasado el último día con tolerancia, salta a la que sigue. */
export function proximaCuota(hoyISO: string): CuotaAguinaldo {
  const anio = Number(hoyISO.slice(0, 4));
  return [cuotaDe(anio, 0), cuotaDe(anio, 1), cuotaDe(anio + 1, 0)].find((c) => hoyISO <= c.topeISO)!;
}

/** "30 de junio" */
export function diaYMes(iso: string): string {
  const d = deISO(iso);
  return `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
}

/** "miércoles 30 de junio" */
export function diaSemanaYMes(iso: string): string {
  return `${DIAS[deISO(iso).getUTCDay()]} ${diaYMes(iso)}`;
}

/** "21, 22, 23 y 24 de diciembre" */
export function listaDeDias(isos: string[]): string {
  const dias = isos.map((x) => deISO(x).getUTCDate());
  const mes = MESES[deISO(isos[isos.length - 1]).getUTCMonth()];
  return `${dias.slice(0, -1).join(", ")} y ${dias[dias.length - 1]} de ${mes}`;
}
