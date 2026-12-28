// Escala del monotributo y ventana de recategorización.
// Los importes NO se escriben acá: están en monotributo-escala.ts, que genera
// scripts/gen_monotributo.ts con la tabla de ARCA (paso «monotributo» de datos-vivos).
// REGLA DE ORO: esos valores se actualizan SOLO desde la fuente oficial, nunca desde blogs.
import { ESCALA_PROXIMA, ESCALA_VIGENTE } from "@/data/monotributo-escala";
import { enHoraAR } from "@/lib/hora-argentina";
import { mediodiaDeHoy } from "@/lib/hoy";

export type Categoria = {
  cat: string;
  ingresosBrutosMax: number; // tope de facturación anual (últimos 12 meses)
  superficieM2: number;
  energiaKw: number;
  alquileresMax: number;
  precioUnitarioMax: number; // solo venta de cosas muebles
  impuestoServicios: number;
  impuestoVenta: number;
  sipa: number;
  obraSocial: number;
  totalServicios: number;
  totalVenta: number;
};

export type EscalaMonotributo = {
  /** Primer día en que rige, en ISO: siempre 1 de febrero o 1 de agosto. */
  desde: string;
  /** Día en que se leyó la tabla de ARCA, en ISO. */
  consultadoEl: string;
  categorias: Categoria[];
};

const MESES_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
] as const;

function enTexto(iso: string): string {
  const [anio, mes, dia] = iso.split("-").map(Number);
  return `${dia} de ${MESES_ES[mes - 1]} de ${anio}`;
}

/** "2026-08-01" → "2027-02-01": ARCA actualiza en febrero y en agosto. */
export function siguienteActualizacion(desde: string): string {
  const [anio, mes] = desde.split("-").map(Number);
  return mes === 2 ? `${anio}-08-01` : `${anio + 1}-02-01`;
}

function vigenciaDe(e: EscalaMonotributo) {
  const [anio, mes] = siguienteActualizacion(e.desde).split("-").map(Number);
  return {
    desde: enTexto(e.desde),
    proximaActualizacion: `${MESES_ES[mes - 1]} ${anio}`,
    fuenteUrl: "https://www.afip.gob.ar/monotributo/categorias.asp",
    consultadoEl: enTexto(e.consultadoEl),
  };
}

export const VIGENCIA = vigenciaDe(ESCALA_VIGENTE);
export const CATEGORIAS: Categoria[] = ESCALA_VIGENTE.categorias;
export const TOPE_MAXIMO = CATEGORIAS[CATEGORIAS.length - 1].ingresosBrutosMax;

// La tabla con la que se hace el trámite: ARCA publica la nueva a mediados de enero y de julio, y desde
// ese día recategoriza con esos topes aunque rijan el mes siguiente. La usan la planilla paga, su vista
// previa y el prefill, y los tres tienen que mirar la misma (check_prefill_planillas).
const ESCALA_DEL_TRAMITE = ESCALA_PROXIMA ?? ESCALA_VIGENTE;
export const CATEGORIAS_DEL_TRAMITE: Categoria[] = ESCALA_DEL_TRAMITE.categorias;
export const VIGENCIA_DEL_TRAMITE = vigenciaDe(ESCALA_DEL_TRAMITE);

// ---------------------------------------------------------------------------
// VENTANA DE RECATEGORIZACIÓN — se DERIVA, no se escribe a mano.
//
// Fuentes oficiales:
// https://www.afip.gob.ar/monotributo/ayuda/recategorizacion.asp (consultada el 5/8/2026)
//   · "La recategorización se realiza dos veces por año: En febrero. En agosto."
//   · "El trámite puede realizarse hasta el día 5."
//   · Vigencia de la nueva categoría: la de agosto rige desde el período devengado
//     agosto hasta enero inclusive; la de febrero, desde febrero hasta julio inclusive.
// Ley 24.977, Anexo, art. 9 (consultada el 24/12/2026): los doce meses se cuentan «a la finalización
//   de cada semestre calendario», o sea de enero a diciembre para febrero y de julio a junio para
//   agosto. Hasta el 24/12/2026 acá decía «febrero a enero» y «agosto a julio», y la planilla paga
//   rotulaba esos meses.
// Novedad 5497 de ARCA (15/1/2026): el trámite abre el día que publica la tabla nueva, a mediados de
//   enero, y se hace con los topes nuevos.
//
// POR QUÉ DERIVADA (5/8/2026): estas fechas no dependen de ninguna resolución, son la regla
// permanente del régimen. Tenerlas como string obligaba a rotarlas a mano dos veces por año. El día 6
// la página ya habla sola de la ventana siguiente.
// ---------------------------------------------------------------------------

export type VentanaRecategorizacion = {
  /** Mes de la ventana: 2 (febrero) u 8 (agosto). */
  mes: 2 | 8;
  anio: number;
  /** Último día para hacer el trámite, en ISO (el día 5, inclusive). */
  cierreISO: string;
  /** "hasta el 5 de agosto de 2026" */
  textoCierre: string;
  /** "agosto de 2026" */
  textoMes: string;
  /** true si hoy ya se puede hacer el trámite: desde que ARCA publica la tabla nueva hasta el día 5. */
  abierta: boolean;
  /** Días que faltan para el cierre (0 = cierra hoy). */
  diasParaElCierre: number;
  /** "agosto de 2026" — primer período devengado con la cuota nueva. */
  rigeDesde: string;
  /** "enero de 2027" — último período devengado con esa categoría. */
  rigeHasta: string;
  /** "julio de 2025 y junio de 2026": los 12 meses de actividad que se evalúan. */
  dozeMeses: string;
};

/** Componentes de la fecha en hora argentina (del tzdata), sin depender del TZ del server. */
function fechaAR(d: Date): { anio: number; mes: number; dia: number } {
  const t = enHoraAR(d);
  return { anio: t.getUTCFullYear(), mes: t.getUTCMonth() + 1, dia: t.getUTCDate() };
}

const isoDe = (anio: number, mes: number, dia: number) =>
  `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;

/**
 * La ventana de recategorización vigente o la próxima que viene. El día 6 de febrero y de agosto
 * pasa sola a la siguiente.
 */
export function ventanaRecategorizacion(
  hoy: Date = mediodiaDeHoy(),
  escala: Pick<EscalaMonotributo, "desde" | "consultadoEl"> = ESCALA_DEL_TRAMITE,
): VentanaRecategorizacion {
  const { anio, mes, dia } = fechaAR(hoy);

  // Candidatas en orden; la primera que todavía no cerró es la que corresponde.
  const candidatas: Array<{ anio: number; mes: 2 | 8 }> = [
    { anio, mes: 2 },
    { anio, mes: 8 },
    { anio: anio + 1, mes: 2 },
  ];
  const v = candidatas.find(
    (c) => c.anio > anio || c.mes > mes || (c.mes === mes && dia <= 5),
  )!;

  const publicada = escala.desde === isoDe(v.anio, v.mes, 1) && escala.consultadoEl <= isoDe(anio, mes, dia);
  const abierta = publicada || (v.anio === anio && v.mes === mes && dia <= 5);
  const cierreUTC = Date.UTC(v.anio, v.mes - 1, 5);
  const hoyUTC = Date.UTC(anio, mes - 1, dia);
  const nombreMes = MESES_ES[v.mes - 1];

  // Agosto rige devengado agosto→enero del año siguiente; febrero, febrero→julio.
  const rige =
    v.mes === 8
      ? { desde: `agosto de ${v.anio}`, hasta: `enero de ${v.anio + 1}` }
      : { desde: `febrero de ${v.anio}`, hasta: `julio de ${v.anio}` };

  const dozeMeses =
    v.mes === 8
      ? `julio de ${v.anio - 1} y junio de ${v.anio}`
      : `enero y diciembre de ${v.anio - 1}`;

  return {
    mes: v.mes,
    anio: v.anio,
    cierreISO: isoDe(v.anio, v.mes, 5),
    textoCierre: `hasta el 5 de ${nombreMes} de ${v.anio}`,
    textoMes: `${nombreMes} de ${v.anio}`,
    abierta,
    diasParaElCierre: Math.round((cierreUTC - hoyUTC) / 86_400_000),
    rigeDesde: rige.desde,
    rigeHasta: rige.hasta,
    dozeMeses,
  };
}

export const RECATEGORIZACION = {
  /** Derivado de la fecha — ver ventanaRecategorizacion(). Nunca se escribe a mano. */
  get proximaVentana(): string {
    return ventanaRecategorizacion().textoCierre;
  },
  /** "lo que facturaste entre enero y diciembre de 2026" */
  get periodoEvaluado(): string {
    return `lo que facturaste entre ${ventanaRecategorizacion().dozeMeses}`;
  },
  fuenteUrl: "https://www.afip.gob.ar/monotributo/ayuda/recategorizacion.asp",
};
