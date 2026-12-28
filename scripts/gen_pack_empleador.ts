/**
 * Genera private/pack-empleador-<convenio>-2026.xlsx: el «pack del empleador» que se suma con una
 * casilla al comprar la planilla de un convenio (docs/decisiones/pack-empleador.md).
 *
 * Un libro por convenio con tres documentos que salen de los mismos datos: el recibo de sueldo del
 * art. 140 LCT (original y duplicado, con el neto en letras), el aguinaldo del semestre y la
 * liquidación final. La persona carga empleador y empleado una sola vez en «Datos».
 *
 * Los números NO se copian: el básico sale de src/data/ (la escala del mes vigente al buildear) y
 * las cuentas replican los motores del sitio. scripts/check_pack_empleador.ts abre el archivo con
 * HyperFormula y lo compara contra calcularComercio, calcularUocra, calcularCamioneros,
 * calcularCasasParticulares, calcularAguinaldo(Comercio), calcularIndemnizacion y
 * calcularDespidoCasas. Si cambiás una fórmula acá, el check te dice si se separó del sitio.
 *
 * Uso: npx -y tsx scripts/gen_pack_empleador.ts   (lo corre gen_planilla_todas.ts en el prebuild)
 */

import ExcelJS from "exceljs";
import path from "node:path";
import fs from "node:fs";
import {
  CATEGORIAS_COMERCIO,
  MESES_COMERCIO,
  COMERCIO_ANTIGUEDAD_POR_ANIO,
  COMERCIO_PRESENTISMO_FRACCION,
  COMERCIO_FUENTES,
  respaldoComercioDe,
} from "../src/data/convenios/comercio";
import {
  CATEGORIAS_UOCRA,
  MESES_UOCRA,
  ZONAS_UOCRA,
  UOCRA_ASISTENCIA_PERFECTA,
  UOCRA_APORTE_SOLIDARIO,
  UOCRA_HORAS_MES_PROMEDIO,
  UOCRA_FUENTES,
  respaldoUocraDe,
} from "../src/data/convenios/uocra";
import {
  CATEGORIAS_CAMIONEROS,
  MESES_CAMIONEROS,
  CAMIONEROS_ANTIGUEDAD_POR_ANIO,
  CAMIONEROS_FUENTES,
  basicoCamioneros,
} from "../src/data/convenios/camioneros";
import {
  escalaDe,
  mesVigente,
  maxAniosAntiguedad,
  ZONA_DESFAVORABLE,
  JORNADA,
  CASAS_PARTICULARES_FUENTES,
} from "../src/data/casas-particulares";
import { ESCALA_VACACIONES, DIVISOR_VACACIONES } from "../src/data/vacaciones";
import { INDEMNIZACION_FUENTES, PISO_TOPE } from "../src/data/indemnizacion";
import { PREAVISO, PRUEBA_MESES_VIGENTE } from "../src/data/despido-casas-particulares";
import { hoyAR } from "../src/lib/hoy";
import { ARS_FMT, BORDE, S, hojaFuentes, relleno } from "./gen_planilla_estilos";

export type ConvenioPack = "comercio" | "uocra" | "camioneros" | "casas";
export const CONVENIOS_PACK: ConvenioPack[] = ["comercio", "uocra", "camioneros", "casas"];

export const ARCHIVO_PACK: Record<ConvenioPack, string> = {
  comercio: "pack-empleador-comercio-2026.xlsx",
  uocra: "pack-empleador-uocra-2026.xlsx",
  camioneros: "pack-empleador-camioneros-2026.xlsx",
  casas: "pack-empleador-casas-particulares-2026.xlsx",
};

export const HOJAS_PACK = {
  datos: "Datos",
  recibo: "Recibo",
  aguinaldo: "Aguinaldo",
  liquidacion: "Liquidación final",
  escala: "Escala",
  letras: "Letras",
} as const;

export const MOTIVOS_EGRESO = ["Renuncia", "Despido sin causa", "Despido con causa", "Mutuo acuerdo"] as const;

// ─── Celdas de «Datos» (las lee el check) ────────────────────────────────────

export const DATOS = {
  empleador: "B5",
  cuit: "B6",
  domicilio: "B7",
  empleado: "B10",
  cuil: "B11",
  legajo: "B12",
  ingreso: "B13",
  categoria: "B14",
  // Tres campos que cambian de significado por convenio (ver ETIQUETAS_EXTRA).
  extra1: "B15",
  extra2: "B16",
  extra3: "B17",
  extra4: "B18",
  periodo: "B21",
  anios: "B22",
} as const;

const ETIQUETAS_EXTRA: Record<ConvenioPack, [string, string, string, string]> = {
  comercio: ["¿Cobra presentismo?", "", "", ""],
  uocra: ["Zona", "Horas trabajadas en el mes", "¿Cobra asistencia perfecta?", "¿Aporte solidario o cuota sindical (2 %)?"],
  camioneros: ["", "", "", ""],
  casas: ["Modalidad", "Horas por semana", "¿Zona desfavorable?", ""],
};

// ─── Celdas del «Recibo» (las lee el check) ──────────────────────────────────

export const RECIBO = {
  totalRem: "C27",
  totalNoRem: "D27",
  totalDesc: "E27",
  neto: "E29",
  letras: "B30",
  duplicadoNeto: "E62",
  otrosRem: "C22",
  otrosDesc: "E22",
} as const;

// ─── Celdas del «Aguinaldo» ──────────────────────────────────────────────────

export const AGUINALDO = {
  anio: "B5",
  semestre: "B6",
  egreso: "B7",
  primerMesRem: "B11",
  primerMesNoRem: "C11",
  mejorRem: "B18",
  mejorNoRem: "C18",
  diasTotales: "B20",
  diasTrabajados: "B21",
  sacRem: "B23",
  sacNoRem: "B24",
  sacBruto: "B25",
  descuentos: "B26",
  sacNeto: "B27",
} as const;

// ─── Celdas de la «Liquidación final» ────────────────────────────────────────

export const LIQ = {
  egreso: "B5",
  motivo: "B6",
  preaviso: "B7",
  remuneracion: "B8",
  tope: "B9",
  gozados: "B10",
  horasPendientes: "B11",
  horasJornada: "B12",
  // Resultados (columna C = importe)
  haberesMes: "C17",
  sac: "C18",
  vacaciones: "C19",
  sacVacaciones: "C20",
  indemnizacion: "C21",
  preavisoImporte: "C22",
  sacPreaviso: "C23",
  integracion: "C24",
  sacIntegracion: "C25",
  total: "C27",
  fondoCese: "C30",
} as const;

// ─── Datos del convenio: el mes vigente al buildear ──────────────────────────

const HOY = hoyAR();
const HOY_ISO: string = String(HOY).slice(0, 10);
const [HOY_A, HOY_M] = HOY_ISO.split("-").map(Number);
const vigente = <T extends { anio: number; mes: number }>(meses: T[]): T => {
  const hasta = meses.filter((m) => m.anio * 12 + m.mes <= HOY_A * 12 + HOY_M);
  return hasta.at(-1) ?? meses[0];
};

export function mesComercioPack() {
  return vigente(MESES_COMERCIO);
}
export function mesUocraPack() {
  return vigente(MESES_UOCRA);
}
export function mesCamionerosPack() {
  return vigente(MESES_CAMIONEROS.filter((m) => basicoCamioneros(m.id, CATEGORIAS_CAMIONEROS[0].id) !== null));
}
export function mesCasasPack() {
  return mesVigente(HOY_ISO);
}

// Serial de Excel (sistema 1900, origen 30/12/1899: el mismo que usa HyperFormula por defecto).
export function serial(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86_400_000);
}

// ─── Números en letras (0..999), para «Son pesos» del recibo ─────────────────

const UNIDADES = ["", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve"];
const DIEZ_A_VEINTINUEVE = [
  "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve",
  "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve",
];
const DECENAS = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
const CENTENAS = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];

export function enLetras999(n: number): string {
  if (n === 0) return "";
  if (n === 100) return "cien";
  const c = Math.floor(n / 100);
  const resto = n % 100;
  let t = "";
  if (resto >= 10 && resto <= 29) t = DIEZ_A_VEINTINUEVE[resto - 10];
  else if (resto >= 30) t = DECENAS[Math.floor(resto / 10)] + (resto % 10 ? ` y ${UNIDADES[resto % 10]}` : "");
  else t = UNIDADES[resto];
  return [CENTENAS[c], t].filter(Boolean).join(" ");
}

/** Forma que va delante de «mil» o «millones»: «veintiún mil», «ciento un mil». */
export function apocope(t: string): string {
  return t.replace(/veintiuno$/, "veintiún").replace(/uno$/, "un");
}

/** El mismo texto que arma la fórmula del recibo, para que el check lo compare. */
export function netoEnLetras(neto: number): string {
  const n = Math.round(neto * 100) / 100;
  const entero = Math.floor(n);
  const centavos = Math.round((n - entero) * 100);
  const mill = Math.floor(entero / 1_000_000);
  const miles = Math.floor((entero % 1_000_000) / 1000);
  const unid = entero % 1000;
  const p1 = mill === 0 ? "" : mill === 1 ? "un millón " : `${apocope(enLetras999(mill))} millones `;
  const p2 = miles === 0 ? "" : miles === 1 ? "mil " : `${apocope(enLetras999(miles))} mil `;
  const p3 = unid === 0 ? (entero === 0 ? "cero" : "") : enLetras999(unid);
  const txt = `${p1}${p2}${p3}`.replace(/\s+/g, " ").trim();
  return `SON PESOS ${txt.toUpperCase()} CON ${String(centavos).padStart(2, "0")}/100`;
}

// ─── Helpers de celdas ───────────────────────────────────────────────────────

const F = (s: string) => ({ formula: s.replace(/^=/, "") });

function etiqueta(ws: ExcelJS.Worksheet, ref: string, texto: string, opts: { negrita?: boolean; fill?: ExcelJS.Fill } = {}) {
  const c = ws.getCell(ref);
  c.value = texto;
  c.fill = opts.fill ?? S.label;
  c.border = BORDE;
  c.alignment = { horizontal: "left", vertical: "middle", indent: 1, wrapText: true };
  if (opts.negrita) c.font = { bold: true };
}

function input(ws: ExcelJS.Worksheet, ref: string, valor: ExcelJS.CellValue, numFmt?: string) {
  const c = ws.getCell(ref);
  c.value = valor;
  c.fill = S.input;
  c.border = BORDE;
  c.font = { bold: true };
  c.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  if (numFmt) c.numFmt = numFmt;
}

function formula(ws: ExcelJS.Worksheet, ref: string, f: string, opts: { fmt?: string; total?: boolean; fill?: ExcelJS.Fill } = {}) {
  const c = ws.getCell(ref);
  c.value = F(f);
  c.fill = opts.fill ?? (opts.total ? S.total : S.output);
  c.border = BORDE;
  c.numFmt = opts.fmt ?? ARS_FMT;
  c.alignment = { horizontal: "right", vertical: "middle" };
  if (opts.total) c.font = { bold: true };
}

function banda(ws: ExcelJS.Worksheet, rango: string, texto: string, argb = "FF1B5E20") {
  ws.mergeCells(rango);
  const c = ws.getCell(rango.split(":")[0]);
  c.value = texto;
  c.font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
  c.fill = relleno(argb);
  c.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
}

function encabezado(ws: ExcelJS.Worksheet, rango: string, texto: string, sub: string) {
  ws.mergeCells(rango);
  const c = ws.getCell(rango.split(":")[0]);
  c.value = texto;
  c.font = { bold: true, size: 15, color: { argb: "FFFFFFFF" } };
  c.fill = relleno("FF14432A");
  c.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  ws.getRow(Number(rango.match(/\d+/)![0])).height = 32;
  const fila = Number(rango.match(/\d+/)![0]) + 1;
  const fin = rango.split(":")[1].replace(/\d+/, String(fila));
  ws.mergeCells(`A${fila}:${fin}`);
  const s = ws.getCell(`A${fila}`);
  s.value = sub;
  s.font = { italic: true, size: 9, color: { argb: "FF5F6B66" } };
  s.alignment = { horizontal: "left", vertical: "middle", indent: 1, wrapText: true };
  ws.getRow(fila).height = 30;
}

function notaEn(ws: ExcelJS.Worksheet, rango: string, texto: string, alto = 30) {
  ws.mergeCells(rango);
  const c = ws.getCell(rango.split(":")[0]);
  c.value = texto;
  c.font = { italic: true, size: 9, color: { argb: "FF6B7280" } };
  c.alignment = { wrapText: true, vertical: "top" };
  ws.getRow(Number(rango.match(/\d+/)![0])).height = alto;
}

function lista(formulae: string): ExcelJS.DataValidation {
  return { type: "list", allowBlank: false, showErrorMessage: true, error: "Elegí una opción de la lista.", formulae: [formulae] };
}

function listaInline(opciones: readonly string[]): ExcelJS.DataValidation {
  const conComa = opciones.find((o) => o.includes(","));
  if (conComa) throw new Error(`Opción de desplegable con coma: «${conComa}»`);
  const txt = opciones.join(",");
  if (txt.length > 250) throw new Error(`Lista de ${txt.length} caracteres: pasala a un rango`);
  return lista(`"${txt}"`);
}

// ─── Escala del convenio ─────────────────────────────────────────────────────

type Escala = {
  mes: string;
  categorias: string[];
  /** Columnas de la hoja Escala (B, C, …) con su título y un valor por categoría. */
  columnas: { titulo: string; valores: (number | null)[] }[];
  fuente: string;
};

function escalaDelConvenio(conv: ConvenioPack): Escala {
  if (conv === "comercio") {
    const m = mesComercioPack();
    return {
      mes: m.etiqueta,
      categorias: CATEGORIAS_COMERCIO.map((c) => c.nombre),
      columnas: [
        { titulo: "Básico (jornada completa)", valores: CATEGORIAS_COMERCIO.map((c) => m.basicos[c.id]) },
        { titulo: "Suma no remunerativa", valores: CATEGORIAS_COMERCIO.map(() => m.noRemunerativo) },
        { titulo: "Asignación extraordinaria", valores: CATEGORIAS_COMERCIO.map(() => m.asignacionExtraordinaria ?? 0) },
      ],
      fuente: `Escala FAECYS de ${m.etiqueta}, verificada el ${COMERCIO_FUENTES.consultadoEl}.`,
    };
  }
  if (conv === "uocra") {
    const m = mesUocraPack();
    const columnas: Escala["columnas"] = [];
    for (const z of ZONAS_UOCRA) {
      columnas.push({
        titulo: `Jornal o mensual · ${z.nombre}`,
        valores: CATEGORIAS_UOCRA.map((c) => (c.mensual ? m.serenoMensual[z.id] : m.jornales[c.id as Exclude<typeof c.id, "sereno">][z.id])),
      });
    }
    for (const z of ZONAS_UOCRA) {
      columnas.push({ titulo: `Suma no remunerativa · ${z.nombre}`, valores: CATEGORIAS_UOCRA.map((c) => m.snr[c.id][z.id]) });
    }
    return { mes: m.etiqueta, categorias: CATEGORIAS_UOCRA.map((c) => c.nombre), columnas, fuente: `Escala UOCRA-CAMARCO de ${m.etiqueta} (CCT 76/75).` };
  }
  if (conv === "camioneros") {
    const m = mesCamionerosPack();
    return {
      mes: m.etiqueta,
      categorias: CATEGORIAS_CAMIONEROS.map((c) => c.nombre),
      columnas: [{ titulo: "Básico mensual", valores: CATEGORIAS_CAMIONEROS.map((c) => basicoCamioneros(m.id, c.id)) }],
      fuente: `Planilla firmada FADEEAC de ${m.etiqueta} (${m.homologacion}).`,
    };
  }
  const m = mesCasasPack();
  const cats = escalaDe(m.id);
  return {
    mes: m.etiqueta,
    categorias: cats.map((c) => c.nombre),
    columnas: [
      { titulo: "Hora con retiro", valores: cats.map((c) => c.horaConRetiro) },
      { titulo: "Hora sin retiro", valores: cats.map((c) => c.horaSinRetiro) },
      { titulo: "Mensual con retiro", valores: cats.map((c) => c.mesConRetiro) },
      { titulo: "Mensual sin retiro", valores: cats.map((c) => c.mesSinRetiro) },
    ],
    fuente: `Resolución CNTCP 6/2026, ${m.anexo} (${m.etiqueta}).`,
  };
}

const ESC_FILA0 = 4;

function hojaEscala(wb: ExcelJS.Workbook, conv: ConvenioPack, e: Escala) {
  const ws = wb.addWorksheet(HOJAS_PACK.escala, { properties: { tabColor: { argb: "FF1565C0" } } });
  ws.columns = [{ width: 36 }, ...e.columnas.map(() => ({ width: 20 }))];
  const ultima = String.fromCharCode(65 + e.columnas.length);
  encabezado(ws, `A1:${ultima}1`, `Escala de ${e.mes}`, e.fuente);
  const h = ws.getRow(ESC_FILA0 - 1);
  h.getCell(1).value = "Categoría";
  e.columnas.forEach((c, i) => (h.getCell(i + 2).value = c.titulo));
  h.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = relleno("FF1565C0");
    c.border = BORDE;
    c.alignment = { wrapText: true, vertical: "middle" };
  });
  h.height = 34;
  e.categorias.forEach((nombre, i) => {
    const r = ws.getRow(ESC_FILA0 + i);
    r.getCell(1).value = nombre;
    r.getCell(1).border = BORDE;
    r.getCell(1).fill = i % 2 ? S.white : S.cebra;
    e.columnas.forEach((c, j) => {
      const cell = r.getCell(j + 2);
      // Una combinación que la escala no tiene (caseros con retiro) queda vacía: la fórmula da error
      // a la vista en vez de liquidar con un cero que parece un número.
      cell.value = c.valores[i] ?? null;
      cell.numFmt = conv === "casas" && j < 2 ? '"$"#,##0.00' : ARS_FMT;
      cell.border = BORDE;
      cell.fill = i % 2 ? S.white : S.cebra;
    });
  });
  const pie = ESC_FILA0 + e.categorias.length + 1;
  notaEn(
    ws,
    `A${pie}:${ultima}${pie}`,
    "La escala se regenera con cada actualización del convenio: el enlace de descarga del mail siempre baja la versión vigente.",
  );
}

/** INDEX sobre la columna `col` (0 = primera columna de valores) de la hoja Escala, por categoría. */
function deEscala(e: Escala, col: number, categoriaRef = `${HOJAS_PACK.datos}!$B$14`): string {
  const letra = String.fromCharCode(66 + col);
  const fin = ESC_FILA0 + e.categorias.length - 1;
  return `INDEX(${HOJAS_PACK.escala}!$${letra}$${ESC_FILA0}:$${letra}$${fin},MATCH(${categoriaRef},${HOJAS_PACK.escala}!$A$${ESC_FILA0}:$A$${fin},0))`;
}

// ─── Hoja «Letras» (oculta) ──────────────────────────────────────────────────

function hojaLetras(wb: ExcelJS.Workbook) {
  const ws = wb.addWorksheet(HOJAS_PACK.letras, { state: "hidden" });
  for (let n = 0; n < 1000; n++) {
    ws.getCell(n + 1, 1).value = enLetras999(n);
    ws.getCell(n + 1, 2).value = apocope(enLetras999(n));
  }
}

// ─── Hoja «Datos» ────────────────────────────────────────────────────────────

const D = (ref: string) => `${HOJAS_PACK.datos}!$${ref.replace(/(\d+)/, "$$$1")}`;

function hojaDatos(wb: ExcelJS.Workbook, conv: ConvenioPack, e: Escala, titulo: string) {
  const ws = wb.addWorksheet(HOJAS_PACK.datos, { properties: { tabColor: { argb: "FFF57C00" } } });
  ws.columns = [{ width: 40 }, { width: 38 }, { width: 4 }, { width: 44 }];
  encabezado(
    ws,
    "A1:D1",
    titulo,
    "Completá las celdas amarillas una sola vez: el recibo, el aguinaldo y la liquidación final se arman solos con estos datos.",
  );

  banda(ws, "A4:B4", "Empleador");
  etiqueta(ws, "A5", "Nombre o razón social");
  input(ws, DATOS.empleador, "Tu empresa S.R.L.");
  etiqueta(ws, "A6", "CUIT");
  input(ws, DATOS.cuit, "30-00000000-0");
  etiqueta(ws, "A7", "Domicilio");
  input(ws, DATOS.domicilio, "Calle 123, Ciudad");

  banda(ws, "A9:B9", "Empleado");
  etiqueta(ws, "A10", "Apellido y nombre");
  input(ws, DATOS.empleado, "Apellido, Nombre");
  etiqueta(ws, "A11", "CUIL");
  input(ws, DATOS.cuil, "20-00000000-0");
  etiqueta(ws, "A12", "Legajo");
  input(ws, DATOS.legajo, 1);
  etiqueta(ws, "A13", "Fecha de ingreso");
  input(ws, DATOS.ingreso, serial("2022-03-01"), "dd/mm/yyyy");
  etiqueta(ws, "A14", "Categoría");
  input(ws, DATOS.categoria, e.categorias[conv === "casas" ? e.categorias.length - 1 : 0]);

  // Copia oculta de las categorías en la misma hoja: un desplegable que lee de otra hoja sale
  // vacío o corrido en Google Sheets (pasó con UOCRA el 21/10/2026).
  e.categorias.forEach((c, i) => {
    const cell = ws.getCell(`F${5 + i}`);
    cell.value = c;
  });
  ws.getColumn("F").hidden = true;
  ws.getCell(DATOS.categoria).dataValidation = lista(`${HOJAS_PACK.datos}!$F$5:$F$${4 + e.categorias.length}`);

  const extras = ETIQUETAS_EXTRA[conv];
  const refs = [DATOS.extra1, DATOS.extra2, DATOS.extra3, DATOS.extra4];
  extras.forEach((txt, i) => {
    if (!txt) return;
    etiqueta(ws, `A${15 + i}`, txt);
  });
  if (conv === "comercio") {
    input(ws, refs[0], "Sí");
    ws.getCell(refs[0]).dataValidation = listaInline(["Sí", "No"]);
  }
  if (conv === "uocra") {
    input(ws, refs[0], ZONAS_UOCRA[0].nombre);
    ws.getCell(refs[0]).dataValidation = listaInline(ZONAS_UOCRA.map((z) => z.nombre));
    input(ws, refs[1], Math.round(UOCRA_HORAS_MES_PROMEDIO * 100) / 100, "0.00");
    input(ws, refs[2], "Sí");
    ws.getCell(refs[2]).dataValidation = listaInline(["Sí", "No"]);
    input(ws, refs[3], "No");
    ws.getCell(refs[3]).dataValidation = listaInline(["Sí", "No"]);
  }
  if (conv === "casas") {
    input(ws, refs[0], "Con retiro");
    ws.getCell(refs[0]).dataValidation = listaInline(["Con retiro", "Sin retiro"]);
    input(ws, refs[1], JORNADA.horasSemanales, "0");
    input(ws, refs[2], "No");
    ws.getCell(refs[2]).dataValidation = listaInline(["Sí", "No"]);
  }

  banda(ws, "A20:B20", "Período");
  etiqueta(ws, "A21", "Mes que se liquida");
  const [pa, pm] = (() => {
    if (conv === "comercio") return [mesComercioPack().anio, mesComercioPack().mes];
    if (conv === "uocra") return [mesUocraPack().anio, mesUocraPack().mes];
    if (conv === "camioneros") return [mesCamionerosPack().anio, mesCamionerosPack().mes];
    const [a, m] = mesCasasPack().id.split("-").map(Number);
    return [a, m];
  })();
  input(ws, DATOS.periodo, serial(`${pa}-${String(pm).padStart(2, "0")}-01`), "mmmm yyyy");
  etiqueta(ws, "A22", "Años de antigüedad al cierre del mes");
  // Años completos entre el ingreso y el último día del mes liquidado.
  formula(ws, DATOS.anios, `=MAX(0,DATEDIF(${DATOS.ingreso},EOMONTH(${DATOS.periodo},0),"Y"))`, { fmt: "0" });

  const ayuda: string[] = [
    "Las celdas amarillas son las tuyas; las verdes las calcula la planilla.",
    `El básico sale de la escala de ${e.mes} (hoja Escala). Si pagás más que el mínimo, cargá la diferencia en «Otros conceptos remunerativos» del recibo.`,
    "Para otro empleado, duplicá el archivo o cambiá estos datos: los tres documentos se rehacen al instante.",
  ];
  if (conv === "casas") ayuda.push(`Con ${JORNADA.horasSemanales} horas semanales o más rige el mínimo mensual de la categoría; con menos, el valor hora.`);
  if (conv === "uocra") ayuda.push("El sereno cobra sueldo mensual: para esa categoría las horas no cuentan.");
  ayuda.forEach((t, i) => notaEn(ws, `D${5 + i * 2}:D${6 + i * 2}`, t, 22));
}

// ─── Hoja «Recibo» (art. 140 LCT) ────────────────────────────────────────────

type Linea = { concepto: string; unidades?: string; rem?: string; noRem?: string; desc?: string };

function lineasRecibo(conv: ConvenioPack, e: Escala): Linea[] {
  const anios = D(DATOS.anios);
  const R = (c: string) => `$${c.replace(/(\d+)/, "$$$1")}`;
  if (conv === "comercio") {
    const basico = deEscala(e, 0);
    const snr = deEscala(e, 1);
    const asig = deEscala(e, 2);
    const pres = `${D(DATOS.extra1)}="Sí"`;
    const a = COMERCIO_ANTIGUEDAD_POR_ANIO;
    const p = COMERCIO_PRESENTISMO_FRACCION;
    return [
      { concepto: "Sueldo básico", unidades: "30 días", rem: `=${basico}` },
      { concepto: "Antigüedad", unidades: `=${anios}&" años"`, rem: `=${R("C15")}*${a}*${anios}` },
      { concepto: "Presentismo", rem: `=IF(${pres},(${R("C15")}+${R("C16")})*${p},0)` },
      { concepto: "Suma no remunerativa (acuerdo)", noRem: `=${snr}` },
      { concepto: "Antigüedad sobre suma no remunerativa", noRem: `=${R("D18")}*${a}*${anios}` },
      { concepto: "Presentismo sobre suma no remunerativa", noRem: `=IF(${pres},(${R("D18")}+${R("D19")})*${p},0)` },
      { concepto: "Asignación extraordinaria", noRem: `=${asig}` },
    ];
  }
  if (conv === "uocra") {
    const zonas = ZONAS_UOCRA.map((z) => z.nombre);
    // La columna de la escala depende de la zona elegida: 0..3 jornal/mensual, 4..7 SNR.
    const zIdx = `MATCH(${D(DATOS.extra1)},{"${zonas.join('","')}"},0)`;
    const jornal = `CHOOSE(${zIdx},${[0, 1, 2, 3].map((i) => deEscala(e, i)).join(",")})`;
    const snr = `CHOOSE(${zIdx},${[4, 5, 6, 7].map((i) => deEscala(e, i)).join(",")})`;
    const sereno = `${D(DATOS.categoria)}="${CATEGORIAS_UOCRA.find((c) => c.mensual)!.nombre}"`;
    return [
      {
        concepto: "Jornal por horas trabajadas (o mensual del sereno)",
        unidades: `=IF(${sereno},"mensual",TEXT(${D(DATOS.extra2)},"0.00")&" h")`,
        rem: `=IF(${sereno},${jornal},${jornal}*${D(DATOS.extra2)})`,
      },
      { concepto: "Asistencia perfecta (20 %)", rem: `=IF(${D(DATOS.extra3)}="Sí",${R("C15")}*${UOCRA_ASISTENCIA_PERFECTA},0)` },
      { concepto: "Suma no remunerativa (acuerdo)", noRem: `=${snr}` },
    ];
  }
  if (conv === "camioneros") {
    return [
      { concepto: "Sueldo básico", unidades: "30 días", rem: `=${deEscala(e, 0)}` },
      { concepto: "Antigüedad", unidades: `=${anios}&" años"`, rem: `=${R("C15")}*${CAMIONEROS_ANTIGUEDAD_POR_ANIO}*${anios}` },
    ];
  }
  const conRetiro = `${D(DATOS.extra1)}="Con retiro"`;
  const zona = `IF(${D(DATOS.extra3)}="Sí",${1 + ZONA_DESFAVORABLE.porcentaje / 100},1)`;
  const hora = `ROUND(IF(${conRetiro},${deEscala(e, 0)},${deEscala(e, 1)})*${zona},2)`;
  const mensual = `ROUND(IF(${conRetiro},${deEscala(e, 2)},${deEscala(e, 3)})*${zona},2)`;
  const horasSem = `MAX(0,MIN(${D(DATOS.extra2)},${JORNADA.horasSemanales}))`;
  const horasMes = `ROUND(${horasSem}*52/12,2)`;
  const porHoras = `ROUND(${hora}*${horasMes},2)`;
  const tope = maxAniosAntiguedad(mesCasasPack().id);
  return [
    {
      concepto: "Sueldo básico (mínimo mensual o valor hora)",
      unidades: `=TEXT(${horasMes},"0.00")&" h"`,
      rem: `=IF(${horasSem}>=${JORNADA.horasSemanales},MAX(${porHoras},${mensual}),${porHoras})`,
    },
    {
      concepto: "Antigüedad (1 % por año desde el 1/9/2020)",
      unidades: `=MIN(${anios},${tope})&" años"`,
      rem: `=ROUND(${R("C15")}*MIN(${anios},${tope})/100,2)`,
    },
  ];
}

function aportes(conv: ConvenioPack): Linea[] {
  const R = (c: string) => `$${c.replace(/(\d+)/, "$$$1")}`;
  const rem = `${R("C23")}`;
  const noRem = `${R("D23")}`;
  if (conv === "casas") return [{ concepto: "Aportes retenidos (si corresponde)", desc: "=0" }];
  const base: Linea[] = [
    { concepto: "Jubilación (11 %)", unidades: "11 %", desc: `=${rem}*0.11` },
    { concepto: "Ley 19.032 · PAMI (3 %)", unidades: "3 %", desc: `=${rem}*0.03` },
    {
      concepto: conv === "camioneros" ? "Obra social (3 %)" : "Obra social (3 %, también sobre lo no remunerativo)",
      unidades: "3 %",
      desc: `=(${rem}+${noRem})*0.03`,
    },
  ];
  if (conv === "uocra") {
    base.push({ concepto: "Aporte solidario o cuota sindical (2 %)", desc: `=IF(${D(DATOS.extra4)}="Sí",${rem}*${UOCRA_APORTE_SOLIDARIO},0)` });
  }
  return base;
}

// Layout del recibo: filas 15-21 haberes, 22 «otros», 23 subtotal haberes, 24-26 descuentos.
// El check lee totales y neto en celdas fijas (RECIBO), así que los conceptos se acomodan acá.
const REC_HABER_INI = 15;
const REC_HABER_FIN = 21;
const REC_DESC_INI = 24;
const REC_DESC_FIN = 26;

function bloqueRecibo(
  ws: ExcelJS.Worksheet,
  off: number,
  conv: ConvenioPack,
  e: Escala,
  titulo: string,
  copia: string,
  original: boolean,
) {
  const r = (n: number) => n + off;
  const ref = (col: string, n: number) => `${col}${r(n)}`;
  // En el duplicado cada celda apunta a la misma del original: se completa una vez.
  const espejo = (col: string, n: number) => `=${col}${n}`;

  ws.mergeCells(`A${r(1)}:E${r(1)}`);
  const t = ws.getCell(`A${r(1)}`);
  t.value = `RECIBO DE HABERES · ${copia}`;
  t.font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  t.fill = relleno("FF14432A");
  t.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  ws.getRow(r(1)).height = 26;
  ws.mergeCells(`A${r(2)}:E${r(2)}`);
  const sub = ws.getCell(`A${r(2)}`);
  sub.value = `${titulo} · Art. 140 de la Ley de Contrato de Trabajo`;
  sub.font = { italic: true, size: 9, color: { argb: "FF5F6B66" } };

  const filasDatos: [string, string, string, string][] = [
    ["Empleador", `=${D(DATOS.empleador)}`, "CUIT", `=${D(DATOS.cuit)}`],
    ["Domicilio", `=${D(DATOS.domicilio)}`, "Período", `=PROPER(TEXT(${D(DATOS.periodo)},"mmmm yyyy"))`],
    ["Empleado", `=${D(DATOS.empleado)}`, "CUIL", `=${D(DATOS.cuil)}`],
    ["Categoría", `=${D(DATOS.categoria)}`, "Legajo", `=${D(DATOS.legajo)}`],
    ["Fecha de ingreso", `=TEXT(${D(DATOS.ingreso)},"dd/mm/yyyy")`, "Convenio", e.fuente.split(",")[0]],
  ];
  filasDatos.forEach(([a, b, c, d], i) => {
    const n = 4 + i;
    etiqueta(ws, ref("A", n), a);
    formula(ws, ref("B", n), b, { fmt: "@", fill: S.white });
    ws.getCell(ref("B", n)).alignment = { horizontal: "left", indent: 1 };
    etiqueta(ws, ref("C", n), c);
    ws.mergeCells(`${ref("D", n)}:${ref("E", n)}`);
    if (d.startsWith("=")) formula(ws, ref("D", n), d, { fmt: "@", fill: S.white });
    else {
      ws.getCell(ref("D", n)).value = d;
      ws.getCell(ref("D", n)).border = BORDE;
    }
    ws.getCell(ref("D", n)).alignment = { horizontal: "left", indent: 1 };
  });

  // Inc. j del art. 140: período y fecha del último depósito de aportes, y el banco.
  etiqueta(ws, ref("A", 10), "Lugar y fecha de pago");
  etiqueta(ws, ref("C", 10), "Último depósito de aportes");
  etiqueta(ws, ref("A", 11), "Banco del depósito");
  etiqueta(ws, ref("C", 11), "Fecha del depósito");
  if (original) {
    input(ws, ref("B", 10), "Ciudad, 05/__/____");
    ws.mergeCells(`${ref("D", 10)}:${ref("E", 10)}`);
    input(ws, ref("D", 10), "Período anterior");
    input(ws, ref("B", 11), "Banco");
    ws.mergeCells(`${ref("D", 11)}:${ref("E", 11)}`);
    input(ws, ref("D", 11), "__/__/____");
  } else {
    formula(ws, ref("B", 10), espejo("B", 10), { fmt: "@", fill: S.white });
    ws.mergeCells(`${ref("D", 10)}:${ref("E", 10)}`);
    formula(ws, ref("D", 10), espejo("D", 10), { fmt: "@", fill: S.white });
    formula(ws, ref("B", 11), espejo("B", 11), { fmt: "@", fill: S.white });
    ws.mergeCells(`${ref("D", 11)}:${ref("E", 11)}`);
    formula(ws, ref("D", 11), espejo("D", 11), { fmt: "@", fill: S.white });
  }

  const head = ["Concepto", "Unidades", "Remunerativo", "No remunerativo", "Descuentos"];
  head.forEach((h, i) => {
    const c = ws.getCell(r(13), i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = relleno("FF1B5E20");
    c.border = BORDE;
    c.alignment = { horizontal: i === 0 ? "left" : "center", indent: i === 0 ? 1 : 0 };
  });

  const haberes = lineasRecibo(conv, e);
  if (haberes.length > REC_HABER_FIN - REC_HABER_INI + 1) throw new Error("demasiados conceptos de haber");
  const desc = aportes(conv);
  if (desc.length > REC_DESC_FIN - REC_DESC_INI + 2) throw new Error("demasiados descuentos");

  const pintar = (n: number, l: Linea | null, i: number) => {
    const fill = i % 2 ? S.white : S.cebra;
    const a = ws.getCell(ref("A", n));
    a.value = l?.concepto ?? null;
    a.border = BORDE;
    a.fill = fill;
    a.alignment = { horizontal: "left", indent: 1 };
    const u = ws.getCell(ref("B", n));
    u.border = BORDE;
    u.fill = fill;
    u.alignment = { horizontal: "center" };
    if (l?.unidades) u.value = l.unidades.startsWith("=") ? F(original ? l.unidades : espejo("B", n)) : l.unidades;
    (["C", "D", "E"] as const).forEach((col) => {
      const v = col === "C" ? l?.rem : col === "D" ? l?.noRem : l?.desc;
      const c = ws.getCell(ref(col, n));
      c.border = BORDE;
      c.fill = fill;
      c.numFmt = '"$"#,##0.00';
      c.alignment = { horizontal: "right" };
      if (v) c.value = F(original ? v : espejo(col, n));
    });
  };

  for (let n = REC_HABER_INI; n <= REC_HABER_FIN; n++) pintar(n, haberes[n - REC_HABER_INI] ?? null, n);
  // Fila 22: lo que el empleador paga además del convenio y los descuentos que no son de ley.
  pintar(22, { concepto: "Otros conceptos remunerativos / Otros descuentos" }, 22);
  if (original) {
    input(ws, ref("C", 22), 0, '"$"#,##0.00');
    input(ws, ref("E", 22), 0, '"$"#,##0.00');
  } else {
    formula(ws, ref("C", 22), espejo("C", 22), { fmt: '"$"#,##0.00', fill: S.white });
    formula(ws, ref("E", 22), espejo("E", 22), { fmt: '"$"#,##0.00', fill: S.white });
  }
  // Fila 23: subtotales de haberes (base de los aportes).
  etiqueta(ws, ref("A", 23), "Subtotal de haberes", { negrita: true });
  ws.getCell(ref("B", 23)).border = BORDE;
  formula(ws, ref("C", 23), original ? `=SUM(C${REC_HABER_INI}:C22)` : espejo("C", 23), { fmt: '"$"#,##0.00', total: true });
  formula(ws, ref("D", 23), original ? `=SUM(D${REC_HABER_INI}:D22)` : espejo("D", 23), { fmt: '"$"#,##0.00', total: true });
  ws.getCell(ref("E", 23)).border = BORDE;

  // Descuentos: filas 24-26 (+ la 21 libre si hiciera falta no se usa; el cuarto va en la 26 sumado).
  const filasDesc = [24, 25, 26];
  desc.forEach((l, i) => {
    const n = filasDesc[Math.min(i, 2)];
    if (i <= 2) pintar(n, l, n);
    else {
      // Cuarto descuento (UOCRA): comparte la fila 26 con su concepto en la etiqueta.
      const a = ws.getCell(ref("A", n));
      a.value = `${(desc[2].concepto)} · ${l.concepto}`;
      const c = ws.getCell(ref("E", n));
      c.value = F(original ? `${desc[2].desc!}+${l.desc!.replace(/^=/, "")}` : espejo("E", n));
    }
  });
  for (let k = desc.length; k < 3; k++) pintar(filasDesc[k], null, filasDesc[k]);

  etiqueta(ws, ref("A", 27), "Totales", { negrita: true, fill: S.total });
  ws.getCell(ref("B", 27)).border = BORDE;
  ws.getCell(ref("B", 27)).fill = S.total;
  formula(ws, ref("C", 27), original ? "=C23" : espejo("C", 27), { fmt: '"$"#,##0.00', total: true });
  formula(ws, ref("D", 27), original ? "=D23" : espejo("D", 27), { fmt: '"$"#,##0.00', total: true });
  formula(ws, ref("E", 27), original ? "=SUM(E22,E24:E26)" : espejo("E", 27), { fmt: '"$"#,##0.00', total: true });

  ws.mergeCells(`${ref("A", 29)}:${ref("D", 29)}`);
  const nl = ws.getCell(ref("A", 29));
  nl.value = "NETO A COBRAR";
  nl.font = { bold: true, size: 12 };
  nl.fill = S.total;
  nl.border = BORDE;
  nl.alignment = { horizontal: "right", indent: 1 };
  formula(ws, ref("E", 29), original ? "=ROUND(C27+D27-E27,2)" : espejo("E", 29), { fmt: '"$"#,##0.00', total: true });
  ws.getCell(ref("E", 29)).font = { bold: true, size: 12 };

  ws.mergeCells(`${ref("B", 30)}:${ref("E", 30)}`);
  etiqueta(ws, ref("A", 30), "Son pesos");
  if (original) {
    const N = "E29";
    const ent = `INT(ROUND(${N},2))`;
    const cen = `ROUND((ROUND(${N},2)-${ent})*100,0)`;
    const mill = `INT(${ent}/1000000)`;
    const miles = `INT(MOD(${ent},1000000)/1000)`;
    const uni = `MOD(${ent},1000)`;
    const L = (col: "A" | "B", x: string) => `INDEX(${HOJAS_PACK.letras}!$${col}$1:$${col}$1000,${x}+1)`;
    const txt =
      `TRIM(IF(${mill}=0,"",IF(${mill}=1,"un millón ",${L("B", mill)}&" millones "))` +
      `&IF(${miles}=0,"",IF(${miles}=1,"mil ",${L("B", miles)}&" mil "))` +
      `&IF(${uni}=0,IF(${ent}=0,"cero",""),${L("A", uni)}))`;
    formula(ws, ref("B", 30), `="SON PESOS "&UPPER(${txt})&" CON "&IF(${cen}<10,"0","")&${cen}&"/100"`, { fmt: "@", fill: S.white });
  } else {
    formula(ws, ref("B", 30), espejo("B", 30), { fmt: "@", fill: S.white });
  }
  ws.getCell(ref("B", 30)).alignment = { horizontal: "left", indent: 1, wrapText: true };
  ws.getCell(ref("B", 30)).font = { bold: true, size: 9 };
  ws.getRow(r(30)).height = 30;

  ws.getCell(ref("A", 33)).value = "Firma del empleador";
  ws.getCell(ref("D", 33)).value = "Recibí el importe neto de este recibo y el duplicado. Firma del empleado";
  [ref("A", 33), ref("D", 33)].forEach((x) => {
    const c = ws.getCell(x);
    c.font = { size: 9, color: { argb: "FF6B7280" } };
    c.border = { top: { style: "thin", color: { argb: "FF6B7280" } } };
  });
  ws.mergeCells(`${ref("D", 33)}:${ref("E", 33)}`);
}

function hojaRecibo(wb: ExcelJS.Workbook, conv: ConvenioPack, e: Escala, titulo: string) {
  const ws = wb.addWorksheet(HOJAS_PACK.recibo, {
    properties: { tabColor: { argb: "FF1B5E20" } },
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 1, margins: { left: 0.4, right: 0.4, top: 0.4, bottom: 0.4, header: 0, footer: 0 } },
  });
  ws.columns = [{ width: 44 }, { width: 16 }, { width: 19 }, { width: 19 }, { width: 19 }];
  bloqueRecibo(ws, 0, conv, e, titulo, "ORIGINAL PARA EL EMPLEADO", true);
  // El duplicado arranca en la fila 34: así su neto queda en E62 (RECIBO.duplicadoNeto).
  bloqueRecibo(ws, 33, conv, e, titulo, "DUPLICADO PARA EL EMPLEADOR", false);
}

// ─── Hoja «Aguinaldo» ────────────────────────────────────────────────────────

function hojaAguinaldo(wb: ExcelJS.Workbook, conv: ConvenioPack) {
  const ws = wb.addWorksheet(HOJAS_PACK.aguinaldo, { properties: { tabColor: { argb: "FF6A1B9A" } } });
  ws.columns = [{ width: 42 }, { width: 22 }, { width: 22 }, { width: 4 }, { width: 46 }];
  encabezado(ws, "A1:E1", "Aguinaldo (SAC) del semestre", "50 % de la mejor remuneración mensual del semestre, proporcional a los días trabajados (arts. 121 a 123 LCT).");
  const ag = AGUINALDO;
  etiqueta(ws, "A5", "Año");
  input(ws, ag.anio, HOY_A, "0");
  etiqueta(ws, "A6", "Semestre");
  input(ws, ag.semestre, HOY_M <= 6 ? "Primero (enero a junio)" : "Segundo (julio a diciembre)");
  ws.getCell(ag.semestre).dataValidation = listaInline(["Primero (enero a junio)", "Segundo (julio a diciembre)"]);
  etiqueta(ws, "A7", "Fecha de egreso (vacía si sigue trabajando)");
  input(ws, ag.egreso, null, "dd/mm/yyyy");

  const segundo = `LEFT(${ag.semestre},7)="Segundo"`;
  const inicio = `DATE($B$5,IF(${segundo},7,1),1)`;
  const fin = `DATE($B$5,IF(${segundo},12,6),IF(${segundo},31,30))`;

  ["Mes", "Remunerativo", "No remunerativo"].forEach((h, i) => {
    const c = ws.getCell(10, i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = relleno("FF6A1B9A");
    c.border = BORDE;
  });
  // Cada mes arranca con lo que da el recibo; si un mes cobró otra cosa (horas extras, un aumento),
  // se pisa a mano. La asignación extraordinaria de Comercio no integra el SAC.
  const remRecibo = `${HOJAS_PACK.recibo}!$C$27`;
  const noRemRecibo =
    conv === "comercio" ? `${HOJAS_PACK.recibo}!$D$27-${HOJAS_PACK.recibo}!$D$21` : "0";
  for (let i = 0; i < 6; i++) {
    const n = 11 + i;
    formula(ws, `A${n}`, `=PROPER(TEXT(DATE($B$5,IF(${segundo},7,1)+${i},1),"mmmm"))`, { fmt: "@", fill: S.label });
    ws.getCell(`A${n}`).alignment = { horizontal: "left", indent: 1 };
    input(ws, `B${n}`, F(`=${remRecibo}`), '"$"#,##0.00');
    input(ws, `C${n}`, F(`=${noRemRecibo}`), '"$"#,##0.00');
  }
  etiqueta(ws, "A18", "Mejor remuneración del semestre", { negrita: true });
  // El mes con mayor total manda; de ese mes salen las dos partes (remunerativa y no).
  const tot = (n: number) => `(B${n}+C${n})`;
  const maxTot = `MAX(${[11, 12, 13, 14, 15, 16].map(tot).join(",")})`;
  // Total de cada mes en una columna oculta: un rango sumado adentro de MATCH es fórmula matricial
  // y sin Ctrl+Shift+Enter Excel viejo y Google Sheets lo leen distinto.
  for (let n = 11; n <= 16; n++) ws.getCell(`G${n}`).value = F(`=${tot(n)}`);
  ws.getColumn("G").hidden = true;
  formula(ws, ag.mejorRem, `=INDEX(B11:B16,MATCH(${maxTot},G11:G16,0))`, { total: true, fmt: '"$"#,##0.00' });
  formula(ws, ag.mejorNoRem, `=INDEX(C11:C16,MATCH(${maxTot},G11:G16,0))`, { total: true, fmt: '"$"#,##0.00' });

  etiqueta(ws, "A20", "Días del semestre");
  formula(ws, ag.diasTotales, `=${fin}-${inicio}+1`, { fmt: "0" });
  etiqueta(ws, "A21", "Días trabajados en el semestre");
  const desde = `MAX(${D(DATOS.ingreso)},${inicio})`;
  const hasta = `IF(ISBLANK(${ag.egreso}),${fin},MIN(${ag.egreso},${fin}))`;
  formula(ws, ag.diasTrabajados, `=IF(${desde}>${hasta},0,MIN(${hasta}-${desde}+1,${ag.diasTotales}))`, { fmt: "0" });

  etiqueta(ws, "A23", "SAC remunerativo");
  formula(ws, ag.sacRem, `=${ag.mejorRem}/2*${ag.diasTrabajados}/${ag.diasTotales}`, { fmt: '"$"#,##0.00' });
  etiqueta(ws, "A24", "SAC no remunerativo");
  formula(ws, ag.sacNoRem, `=${ag.mejorNoRem}/2*${ag.diasTrabajados}/${ag.diasTotales}`, { fmt: '"$"#,##0.00' });
  etiqueta(ws, "A25", "Aguinaldo bruto", { negrita: true });
  formula(ws, ag.sacBruto, `=${ag.sacRem}+${ag.sacNoRem}`, { total: true, fmt: '"$"#,##0.00' });
  etiqueta(ws, "A26", conv === "casas" ? "Aportes retenidos" : "Descuentos (17 % y 3 % sobre lo no remunerativo)");
  formula(ws, ag.descuentos, conv === "casas" ? "=0" : `=${ag.sacRem}*0.17+${ag.sacNoRem}*0.03`, { fmt: '"$"#,##0.00' });
  etiqueta(ws, "A27", "Aguinaldo neto a pagar", { negrita: true, fill: S.total });
  formula(ws, ag.sacNeto, `=ROUND(${ag.sacBruto}-${ag.descuentos},2)`, { total: true, fmt: '"$"#,##0.00' });

  const notas = [
    "Se paga en dos cuotas: la primera hasta el 30 de junio y la segunda hasta el 18 de diciembre (el pago tiene 4 días hábiles de gracia).",
    conv === "comercio"
      ? "En Comercio la suma no remunerativa del acuerdo integra la mejor remuneración; la asignación extraordinaria por única vez, no."
      : conv === "casas"
        ? "En casas particulares el SAC es el 50 % de la mayor remuneración mensual del semestre (Ley 26.844, art. 26)."
        : "Si un acuerdo dice que su suma no remunerativa integra el aguinaldo, cargala en la columna de no remunerativo.",
    "Si el empleado no trabajó el semestre completo (ingresó o se fue en el medio), el cálculo es proporcional solo: cargá la fecha de egreso arriba.",
  ];
  notas.forEach((t, i) => notaEn(ws, `E${5 + i * 3}:E${7 + i * 3}`, t, 18));
}

// ─── Hoja «Liquidación final» ────────────────────────────────────────────────

function hojaLiquidacion(wb: ExcelJS.Workbook, conv: ConvenioPack) {
  const ws = wb.addWorksheet(HOJAS_PACK.liquidacion, { properties: { tabColor: { argb: "FFB71C1C" } } });
  ws.columns = [{ width: 46 }, { width: 22 }, { width: 22 }, { width: 4 }, { width: 50 }];
  const sub =
    conv === "casas"
      ? "Ley 26.844: salario del mes, SAC y vacaciones proporcionales y, si es despido sin causa, preaviso, integración del mes e indemnización del art. 48."
      : conv === "uocra"
        ? "Ley 22.250: salario adeudado, SAC y vacaciones proporcionales. En la construcción no hay preaviso ni indemnización: los reemplaza el Fondo de Cese Laboral."
        : "LCT: días del mes, SAC y vacaciones proporcionales y, si es despido sin causa, indemnización del art. 245, preaviso e integración del mes.";
  encabezado(ws, "A1:E1", "Liquidación final", sub);

  const L = LIQ;
  etiqueta(ws, "A5", "Fecha de egreso");
  input(ws, L.egreso, serial(`${HOY_A}-${String(HOY_M).padStart(2, "0")}-15`), "dd/mm/yyyy");
  etiqueta(ws, "A6", "Motivo");
  input(ws, L.motivo, "Renuncia");
  ws.getCell(L.motivo).dataValidation = listaInline(MOTIVOS_EGRESO);
  const remRecibo = `${HOJAS_PACK.recibo}!$C$27+${HOJAS_PACK.recibo}!$D$27`;
  const uocra = conv === "uocra";
  if (!uocra) {
    etiqueta(ws, "A7", "¿Se dio el preaviso por escrito?");
    input(ws, L.preaviso, "No");
    ws.getCell(L.preaviso).dataValidation = listaInline(["Sí", "No"]);
  }
  etiqueta(ws, "A8", "Mejor remuneración mensual, normal y habitual");
  input(ws, L.remuneracion, F(`=${remRecibo}`), '"$"#,##0.00');
  if (conv === "comercio" || conv === "camioneros") {
    etiqueta(ws, "A9", "Tope del art. 245 del convenio (si lo sabés)");
    input(ws, L.tope, null, '"$"#,##0.00');
  }
  etiqueta(ws, "A10", "Días de vacaciones de este año ya gozados");
  input(ws, L.gozados, 0, "0");
  if (uocra) {
    etiqueta(ws, "A11", "Horas trabajadas del mes todavía sin pagar");
    input(ws, L.horasPendientes, 0, "0.00");
    etiqueta(ws, "A12", "Horas de la jornada habitual (para el día de vacaciones)");
    input(ws, L.horasJornada, 8, "0.0");
  }

  // Auxiliares (columna G, oculta): antigüedad con la misma regla que antiguedadEntre().
  const ing = D(DATOS.ingreso);
  const eg = `$B$5`;
  const aux: [string, string][] = [
    ["G5", `=(YEAR(${eg})-YEAR(${ing}))*12+(MONTH(${eg})-MONTH(${ing}))`],
    ["G6", `=MIN(DAY(${ing}),DAY(EOMONTH(${eg},0)))`],
    ["G7", `=IF(DAY(${eg})>=G6,G5,G5-1)`],
    ["G8", `=IF(DAY(${eg})>=G6,DAY(${eg})-G6,DAY(${eg})+DAY(EOMONTH(${eg},-1))-MIN(DAY(${ing}),DAY(EOMONTH(${eg},-1))))`],
    ["G9", `=INT(G7/12)`],
    ["G10", `=MOD(G7,12)`],
    ["G11", `=DATE(YEAR(${eg}),IF(MONTH(${eg})<=6,1,7),1)`],
    ["G12", `=DATE(YEAR(${eg}),IF(MONTH(${eg})<=6,6,12),IF(MONTH(${eg})<=6,30,31))`],
    ["G13", `=${eg}-MAX(${ing},G11)+1`],
    ["G14", `=G12-G11+1`],
    ["G15", `=${eg}-MAX(${ing},DATE(YEAR(${eg}),1,1))+1`],
    ["G16", `=${eg}-MAX(${ing},DATE(YEAR(${eg}),MONTH(${eg}),1))+1`],
    ["G17", `=${eg}-${ing}+1`],
  ];
  aux.forEach(([c, f]) => (ws.getCell(c).value = F(f)));
  // Días de vacaciones de la escala según la antigüedad al 31/12 del año del egreso (art. 150).
  const tramos = ESCALA_VACACIONES.filter((t) => t.maxAnios !== null) as { maxAnios: number; dias: number }[];
  const ultimo = ESCALA_VACACIONES[ESCALA_VACACIONES.length - 1].dias;
  const escala = tramos.reduceRight(
    (acc, t) => `IF(${ing}>=DATE(YEAR(${eg})-${t.maxAnios},12,31),${t.dias},${acc})`,
    String(ultimo),
  );
  ws.getCell("G18").value = F(`=${escala}`);
  ws.getColumn("G").hidden = true;

  ["Concepto", "Días / meses", "Importe"].forEach((h, i) => {
    const c = ws.getCell(15, i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = relleno("FFB71C1C");
    c.border = BORDE;
  });

  const MR = L.remuneracion;
  const despido = `${L.motivo}="Despido sin causa"`;
  const sinPreaviso = `${L.preaviso}="No"`;
  const linea = (fila: number, concepto: string, unidades: string | null, importe: string, fmtU = "0.00") => {
    etiqueta(ws, `A${fila}`, concepto);
    if (unidades) formula(ws, `B${fila}`, unidades, { fmt: fmtU });
    else {
      ws.getCell(`B${fila}`).border = BORDE;
      ws.getCell(`B${fila}`).fill = S.output;
    }
    formula(ws, `C${fila}`, importe, { fmt: '"$"#,##0.00' });
  };

  if (conv === "casas") {
    const vd = `ROUND(${MR}/30,2)`;
    const dentro = `(G17<=${PRUEBA_MESES_VIGENTE * 30})`;
    const corresponde = `AND(${despido},NOT${dentro})`;
    linea(17, "Salario de los días trabajados del mes", `=DAY(${eg})`, `=ROUND(${vd}*DAY(${eg}),2)`, "0");
    linea(18, "SAC proporcional (art. 28)", "=G13", `=ROUND(${MR}/2*(G13/G14),2)`, "0");
    linea(19, "Vacaciones proporcionales (1 día cada 20 trabajados, art. 30)", `=MAX(0,INT(G17/20)-${L.gozados})`, `=ROUND(B19*${vd},2)`, "0");
    linea(20, "SAC sobre vacaciones", null, "=0");
    ws.getCell("A20").value = "SAC sobre vacaciones (no corresponde en este régimen)";
    const mesesInd = `MAX(G9+IF(G10>3,1,0),1)`;
    linea(21, "Indemnización por antigüedad (art. 48)", `=IF(${corresponde},${mesesInd},0)`, `=IF(${corresponde},ROUND(${MR}*${mesesInd},2),0)`, "0");
    const diasPre = `IF(G7>=12,${PREAVISO.diasDesdeUnAnio},${PREAVISO.diasHastaUnAnio})`;
    linea(22, "Preaviso omitido (art. 43)", `=IF(AND(${corresponde},${sinPreaviso}),${diasPre},0)`, `=ROUND(${vd}*B22,2)`, "0");
    linea(23, "SAC sobre preaviso", null, "=0");
    ws.getCell("A23").value = "SAC sobre preaviso (no corresponde en este régimen)";
    linea(24, "Integración del mes del despido (art. 44)", `=IF(AND(${corresponde},${sinPreaviso}),DAY(EOMONTH(${eg},0))-DAY(${eg}),0)`, `=ROUND(${vd}*B24,2)`, "0");
    linea(25, "SAC sobre integración", null, "=0");
    ws.getCell("A25").value = "SAC sobre integración (no corresponde en este régimen)";
  } else if (uocra) {
    const sereno = `${D(DATOS.categoria)}="${CATEGORIAS_UOCRA.find((c) => c.mensual)!.nombre}"`;
    const jornal = `IF(${D(DATOS.extra2)}>0,${HOJAS_PACK.recibo}!$C$15/${D(DATOS.extra2)},0)`;
    const valorDia = `IF(${sereno},${MR}/${DIVISOR_VACACIONES},${jornal}*MIN(${L.horasJornada},9))`;
    linea(17, "Salario adeudado (horas del mes, o días si es sereno)", `=IF(${sereno},G16,${L.horasPendientes})`, `=IF(${sereno},${MR}/30*B17,${jornal}*B17)`);
    linea(18, "SAC proporcional", "=G13", `=${MR}/2*(G13/G14)`, "0");
    linea(19, "Vacaciones no gozadas", `=MAX(0,G18*G15/365-${L.gozados})`, `=B19*${valorDia}`);
    linea(20, "SAC sobre vacaciones", null, "=C19/12");
    linea(21, "Preaviso e indemnización", null, "=0");
    ws.getCell("A21").value = "Preaviso e indemnización: no corresponden (Ley 22.250)";
    for (const f of [22, 23, 24, 25]) {
      ws.getCell(`A${f}`).border = BORDE;
      ws.getCell(`B${f}`).border = BORDE;
      formula(ws, `C${f}`, "=0", { fmt: '"$"#,##0.00' });
    }
  } else {
    const prueba = `(G7<6)`;
    const corresponde = `AND(${despido},NOT${prueba})`;
    const fraccion = `OR(G10>3,AND(G10=3,G8>0))`;
    const anios = `MAX(G9+IF(${fraccion},1,0),1)`;
    const tope = `AND(N(${L.tope})>0,N(${L.tope})<${MR})`;
    const base = `IF(${tope},MAX(${L.tope},${MR}*${PISO_TOPE}),${MR})`;
    linea(17, "Días trabajados del mes", "=G16", `=${MR}/30*B17`, "0");
    linea(18, "SAC proporcional (art. 123)", "=G13", `=${MR}/2*(G13/G14)`, "0");
    linea(19, "Vacaciones no gozadas (art. 156)", `=MAX(0,G18*G15/365-${L.gozados})`, `=B19*${MR}/${DIVISOR_VACACIONES}`);
    linea(20, "SAC sobre vacaciones", null, "=C19/12");
    linea(21, "Indemnización por antigüedad (art. 245)", `=IF(${corresponde},${anios},0)`, `=IF(${corresponde},MAX(${base}*${anios},${base}),0)`, "0");
    const mesesPre = `IF(OR(G7>60,AND(G7=60,G8>0)),2,1)`;
    linea(22, "Preaviso omitido (arts. 231 y 232)", `=IF(AND(${corresponde},${sinPreaviso}),${mesesPre},0)`, `=${MR}*B22`, "0");
    linea(23, "SAC sobre preaviso", null, "=C22/12");
    linea(24, "Integración del mes del despido (art. 233)", `=IF(AND(${corresponde},${sinPreaviso}),DAY(EOMONTH(${eg},0))-DAY(${eg}),0)`, `=${MR}/30*B24`, "0");
    linea(25, "SAC sobre integración", null, "=C24/12");
  }
  etiqueta(ws, "A27", "Total a pagar", { negrita: true, fill: S.total });
  ws.getCell("B27").border = BORDE;
  ws.getCell("B27").fill = S.total;
  formula(ws, L.total, "=ROUND(SUM(C17:C25),2)", { total: true, fmt: '"$"#,##0.00' });
  ws.getCell(L.total).font = { bold: true, size: 12 };

  if (uocra) {
    etiqueta(ws, "A30", "Fondo de Cese Laboral que debería tener la cuenta (referencia)");
    formula(ws, "B30", "=G7", { fmt: "0" });
    formula(ws, L.fondoCese, `=${MR}*MIN(G7,12)*0.12+${MR}*MAX(G7-12,0)*0.08`, { fmt: '"$"#,##0.00' });
    notaEn(
      ws,
      "A31:C31",
      "Con este sueldo: 12 % el primer año y 8 % después, sin intereses ni aumentos. El trabajador lo retira del banco con la constancia de cese que le entregás vos; no sale de esta liquidación.",
      40,
    );
  }

  const notas =
    conv === "casas"
      ? [
          `Período de prueba: ${PRUEBA_MESES_VIGENTE} meses (art. 7, texto vigente desde el 6/3/2026). Dentro de él no hay indemnización, preaviso ni integración.`,
          "La base del art. 48 es la mejor remuneración mensual, normal y habitual del último año: si hubo aumentos, la más alta.",
          "Renuncia, despido con causa o mutuo acuerdo: se pagan el salario del mes, el SAC y las vacaciones proporcionales.",
        ]
      : uocra
        ? [
            "En la construcción la relación se extingue sin preaviso ni indemnización por antigüedad: el Fondo de Cese Laboral (Ley 22.250) los reemplaza.",
            "Valor del día de vacaciones del jornalizado: el jornal de una jornada habitual (si supera las 8 horas, la real hasta 9).",
            "El sereno cobra mensual: su día de vacaciones vale el sueldo dividido 25.",
          ]
        : [
            "Período de prueba de 6 meses (art. 92 bis): dentro de él no hay indemnización ni preaviso.",
            `Si el convenio tiene tope para el art. 245 y es menor que el sueldo, la base nunca baja del ${Math.round(PISO_TOPE * 100)} % de la remuneración real.`,
            "Renuncia, despido con causa o mutuo acuerdo: se pagan los días del mes, el SAC y las vacaciones proporcionales. El mutuo acuerdo (art. 241) se firma ante escribano o la autoridad laboral.",
            "Hay que entregar el certificado de trabajo (art. 80) dentro de los 30 días.",
          ];
  notas.forEach((t, i) => notaEn(ws, `E${5 + i * 3}:E${7 + i * 3}`, t, 22));
  notaEn(
    ws,
    "A34:C34",
    "Estimación bruta con los datos cargados. No incluye multas ni rubros que dependan del caso (horas extras adeudadas, diferencias salariales).",
    30,
  );
}

// ─── Armado ──────────────────────────────────────────────────────────────────

export const TITULO_PACK: Record<ConvenioPack, string> = {
  comercio: "Pack del empleador · Empleados de Comercio (CCT 130/75)",
  uocra: "Pack del empleador · Construcción UOCRA (CCT 76/75)",
  camioneros: "Pack del empleador · Camioneros (CCT 40/89)",
  casas: "Pack del empleador · Casas Particulares (Ley 26.844)",
};

function fuentesDe(conv: ConvenioPack): { nombre: string; url: string }[] {
  const lct = INDEMNIZACION_FUENTES.lct;
  if (conv === "comercio") return [...respaldoComercioDe(mesComercioPack().id).fuentes, COMERCIO_FUENTES.cct, lct, INDEMNIZACION_FUENTES.ley27802];
  if (conv === "uocra") {
    return [...respaldoUocraDe(mesUocraPack()).fuentes, UOCRA_FUENTES.cct, UOCRA_FUENTES.ley22250, lct];
  }
  if (conv === "camioneros") return [CAMIONEROS_FUENTES.circular, CAMIONEROS_FUENTES.acuerdo, lct, INDEMNIZACION_FUENTES.ley27802];
  return CASAS_PARTICULARES_FUENTES.lista.slice(0, 4).map((f) => ({ nombre: f.nombre, url: f.url }));
}

export async function generarPack(conv: ConvenioPack, dir = path.join(process.cwd(), "private")): Promise<string> {
  const e = escalaDelConvenio(conv);
  const wb = new ExcelJS.Workbook();
  wb.creator = "calcular.ar";
  wb.created = new Date(`${HOY_ISO}T12:00:00Z`);
  const titulo = TITULO_PACK[conv];
  hojaDatos(wb, conv, e, titulo);
  hojaRecibo(wb, conv, e, titulo);
  hojaAguinaldo(wb, conv);
  hojaLiquidacion(wb, conv);
  hojaEscala(wb, conv, e);
  hojaLetras(wb);
  hojaFuentes(
    wb,
    fuentesDe(conv),
    new Date(`${HOY_ISO}T12:00:00Z`).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
    [],
    "Pack del empleador de calcular.ar. Se actualiza con cada escala nueva del convenio: el enlace del mail siempre baja la versión vigente.",
  );
  fs.mkdirSync(dir, { recursive: true });
  const ruta = path.join(dir, ARCHIVO_PACK[conv]);
  await wb.xlsx.writeFile(ruta);
  return ruta;
}

export async function generarPacksEmpleador(): Promise<string[]> {
  const out: string[] = [];
  for (const c of CONVENIOS_PACK) out.push(await generarPack(c));
  return out;
}

if (process.argv[1] && /gen_pack_empleador\.ts$/.test(process.argv[1].replace(/\\/g, "/"))) {
  generarPacksEmpleador()
    .then((r) => r.forEach((x) => console.log("OK ", x)))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
