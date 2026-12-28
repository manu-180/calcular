import { CASAS_PARTICULARES_FUENTES, ESCALAS_POR_MES, mesVigente, vigenciaCasas } from "@/data/casas-particulares";
import { CAMIONEROS_PROXIMA_PARITARIA, MESES_CAMIONEROS, basicoCamioneros } from "@/data/convenios/camioneros";
import { COMERCIO_ACUERDOS, COMERCIO_PROXIMA_PARITARIA, MESES_COMERCIO } from "@/data/convenios/comercio";
import { MESES_UOCRA, UOCRA_HORAS_MES_PROMEDIO, UOCRA_PROXIMA_PARITARIA, respaldoUocraDe } from "@/data/convenios/uocra";
import { textoProximaParitaria } from "@/lib/convenios";
import { formatARS } from "@/lib/formato";
import { hoyAR, periodoDeMes, vigenteEn } from "@/lib/hoy";
import { ULTIMO_PERIODO, inflacionEntre, nombrePeriodo, sumarMeses, type Periodo } from "@/lib/inflacion";

export type GremioId = "comercio" | "uocra" | "camioneros" | "casas";

export type Paritaria = {
  id: GremioId;
  gremio: string;
  convenio: string;
  /** Con qué documento se fijó: «Acuerdo del 27/10/2026». */
  acuerdo: string;
  fuente: { nombre: string; url: string };
  /** Aumento de cada mes con acuerdo, en %. Un mes que no está es un mes sin acuerdo. */
  aumentos: ReadonlyMap<Periodo, number>;
  proxima: string;
  sueldo: string;
  calculadora: string;
  planilla: string;
};

const uno = (n: number) => Math.round(n * 10) / 10;

function acuerdoDel(meses: readonly { cambios: string }[]): string {
  for (let i = meses.length - 1; i >= 0; i--) {
    const m = /acuerdo del (\d{1,2}\/\d{1,2}\/\d{4})/i.exec(meses[i].cambios);
    if (m) return `Acuerdo del ${m[1]}`;
  }
  return "Último acuerdo";
}

const aumentosDe = (meses: readonly { mes: number; anio: number; aumentoPct?: number }[]) =>
  new Map(meses.flatMap((m) => (m.aumentoPct === undefined ? [] : [[periodoDeMes(m), m.aumentoPct] as const])));

// Los tramos de Comercio son acumulados sobre un mismo mes base (1,9, 3,8 y 5,7): lo que se firmó para cada
// mes es la diferencia con el tramo anterior. Contra el mes pasado da un poco menos (1,8% en diciembre), y
// por eso la frase del sueldo dice sobre qué mes se cuenta.
function aumentosComercio(): Map<Periodo, number> {
  const r = new Map<Periodo, number>();
  for (const a of COMERCIO_ACUERDOS)
    a.tramos.forEach((t, i) => {
      const mes = MESES_COMERCIO.find((m) => m.id === t.mesId);
      if (mes) r.set(periodoDeMes(mes), uno(t.porcentaje - (i ? a.tramos[i - 1].porcentaje : 0)));
    });
  return r;
}

export function ultimoConAcuerdo(p: Paritaria): Periodo {
  return [...p.aumentos.keys()].sort().at(-1)!;
}

export const UOCRA_COMPROBADO_A_MANO = UOCRA_PROXIMA_PARITARIA.comprobadoEl;

export function paritarias(hoyISO: string = hoyAR(), uocraComprobadoEl: string = UOCRA_COMPROBADO_A_MANO): Paritaria[] {
  const periodo = hoyISO.slice(0, 7);
  const base = MESES_COMERCIO.find((m) => m.id === COMERCIO_ACUERDOS.at(-1)!.mesBase)!;
  const comercio = vigenteEn(MESES_COMERCIO, periodoDeMes, periodo);
  const uocra = vigenteEn(MESES_UOCRA, periodoDeMes, periodo);
  const camioneros = vigenteEn(MESES_CAMIONEROS, periodoDeMes, periodo);
  const casas = mesVigente(hoyISO);
  const casasUltimo = ESCALAS_POR_MES.at(-1)!;
  const casasSigue = nombrePeriodo(sumarMeses(casasUltimo.id, 1));
  const vigCasas = vigenciaCasas();

  return [
    {
      id: "comercio",
      gremio: "Empleados de Comercio",
      convenio: "CCT 130/75",
      acuerdo: `Acuerdo del ${COMERCIO_ACUERDOS.at(-1)!.firmado}`,
      fuente: COMERCIO_ACUERDOS.at(-1)!.fuentes[0],
      aumentos: aumentosComercio(),
      proxima:
        hoyISO < COMERCIO_PROXIMA_PARITARIA.desdeISO
          ? `Se vuelven a reunir en ${COMERCIO_PROXIMA_PARITARIA.cuando}. Desde ese mes no hay aumento firmado, solo el pase de $20.000 no remunerativos al básico.`
          : `El acuerdo dice que se reúnen en ${COMERCIO_PROXIMA_PARITARIA.cuando} y todavía no se publicó uno nuevo. Mientras tanto, cada mes pasan $20.000 no remunerativos al básico.`,
      sueldo: `Un Vendedor B de jornada completa cobra ${formatARS(comercio.basicos["vendedor-b"] + comercio.noRemunerativo, 0)} brutos en ${nombrePeriodo(periodoDeMes(comercio))}, sin contar antigüedad ni presentismo. Cada aumento de su último acuerdo se cuenta sobre el total de ${nombrePeriodo(periodoDeMes(base))}, no sobre el mes anterior.`,
      calculadora: "/convenios/comercio",
      planilla: "planilla-comercio",
    },
    {
      id: "uocra",
      gremio: "UOCRA (construcción)",
      convenio: "CCT 76/75",
      acuerdo: acuerdoDel(MESES_UOCRA),
      fuente: respaldoUocraDe(MESES_UOCRA.at(-1)!).fuentes[0],
      aumentos: aumentosDe(MESES_UOCRA),
      proxima: textoProximaParitaria(UOCRA_PROXIMA_PARITARIA, hoyISO, uocraComprobadoEl),
      sueldo: `Un Oficial de la zona A cobra ${formatARS(uocra.jornales.oficial.a, 0)} la hora en ${nombrePeriodo(periodoDeMes(uocra))}.`,
      calculadora: "/convenios/uocra",
      planilla: "planilla-uocra",
    },
    {
      id: "camioneros",
      gremio: "Camioneros",
      convenio: "CCT 40/89",
      acuerdo: acuerdoDel(MESES_CAMIONEROS),
      fuente: { nombre: "FADEEAC: planilla salarial firmada", url: MESES_CAMIONEROS.at(-1)!.planillaOficial },
      aumentos: aumentosDe(MESES_CAMIONEROS),
      proxima:
        hoyISO <= CAMIONEROS_PROXIMA_PARITARIA.hastaISO
          ? `Tienen una revisión pactada para ${CAMIONEROS_PROXIMA_PARITARIA.cuando}.`
          : `Tenían una revisión pactada para ${CAMIONEROS_PROXIMA_PARITARIA.cuando} y todavía no se publicó una escala nueva.`,
      sueldo: `Un Chofer de Primera tiene un básico de ${formatARS(basicoCamioneros(camioneros.id, "chofer-primera")!, 0)} en ${nombrePeriodo(periodoDeMes(camioneros))}.`,
      calculadora: "/convenios/camioneros",
      planilla: "planilla-camioneros",
    },
    {
      id: "casas",
      gremio: "Casas particulares",
      convenio: "Ley 26.844",
      acuerdo: vigCasas.resolucion,
      fuente: CASAS_PARTICULARES_FUENTES.lista.find((x) => x.nombre.startsWith(vigCasas.resolucion)) ?? CASAS_PARTICULARES_FUENTES.lista[0],
      aumentos: new Map(ESCALAS_POR_MES.flatMap((m) => (m.incrementoDeclarado === null ? [] : [[m.id, m.incrementoDeclarado] as const]))),
      proxima:
        periodo > casasUltimo.id
          ? `La comisión que fija los sueldos todavía no publicó otra escala: se sigue pagando la de ${casasUltimo.etiqueta}.`
          : `La escala publicada llega hasta ${casasUltimo.etiqueta}. La de ${casasSigue} sale por resolución en el Boletín Oficial.`,
      sueldo: `La hora de tareas generales con retiro está en ${formatARS(casas.filas["tareas-generales"][0]!, 0)} en ${casas.etiqueta}.`,
      calculadora: "/empleada-domestica",
      planilla: "planilla-casas-particulares",
    },
  ];
}

/** Los meses de la tira: dos para atrás, el de hoy y tres para adelante. */
export function mesesDeLaTira(hoyISO: string = hoyAR()): Periodo[] {
  return [-2, -1, 0, 1, 2, 3].map((n) => sumarMeses(hoyISO.slice(0, 7), n));
}

export type ContraPrecios = { id: GremioId; quien: string; aumento: number };

/** Bruto de abril de 2026 contra el último mes con IPC, sin los bonos por única vez. Casas particulares
 *  queda afuera porque su escala arranca en agosto. */
export function contraLosPrecios(): { desde: Periodo; hasta: Periodo; inflacion: number; gremios: ContraPrecios[] } {
  const desde = "2026-04";
  const ultimaEscala = [MESES_COMERCIO, MESES_UOCRA, MESES_CAMIONEROS].map((m) => periodoDeMes(m.at(-1)!)).sort()[0];
  const hasta = ULTIMO_PERIODO < ultimaEscala ? ULTIMO_PERIODO : ultimaEscala;
  const suba = <T extends { mes: number; anio: number }>(meses: readonly T[], bruto: (m: T) => number) => {
    const en = (p: Periodo) => bruto(meses.find((m) => periodoDeMes(m) === p)!);
    return (en(hasta) / en(desde) - 1) * 100;
  };
  return {
    desde,
    hasta,
    inflacion: inflacionEntre(desde, hasta)!,
    gremios: [
      { id: "uocra" as const, quien: "UOCRA, Oficial de zona A", aumento: suba(MESES_UOCRA, (m) => m.jornales.oficial.a * UOCRA_HORAS_MES_PROMEDIO + m.snr.oficial.a) },
      { id: "camioneros" as const, quien: "Camioneros, Chofer de Primera", aumento: suba(MESES_CAMIONEROS, (m) => basicoCamioneros(m.id, "chofer-primera")!) },
      { id: "comercio" as const, quien: "Comercio, Vendedor B", aumento: suba(MESES_COMERCIO, (m) => m.basicos["vendedor-b"] + m.noRemunerativo) },
    ].sort((a, b) => b.aumento - a.aumento),
  };
}
