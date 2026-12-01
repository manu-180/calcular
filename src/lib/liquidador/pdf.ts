import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { Concepto, LiquidacionFinal, ReciboMes } from "@/lib/liquidador/motor";

export type Partes = {
  empleador: string;
  cuit: string | null;
  trabajadora: string;
  cuil: string | null;
  fechaIngreso: string;
};

// Las fuentes estándar de PDF sólo codifican WinAnsi: un carácter fuera de esa tabla (≥, →, comillas
// tipográficas raras) hace tirar a drawText y el mail sale sin recibo.
const WINANSI = /[^\x20-\x7e -ÿ–—‘’“”•…€]/g;
const limpio = (s: string) => s.replace(/\s+/g, " ").replace(WINANSI, "");

const TINTA = rgb(0.09, 0.09, 0.11);
const GRIS = rgb(0.38, 0.38, 0.42);
const LINEA = rgb(0.86, 0.86, 0.88);
const VERDE = rgb(0.02, 0.37, 0.27);
const FONDO = rgb(0.95, 0.98, 0.96);

const pesos = (n: number) => `$ ${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = (iso: string) => iso.split("-").reverse().join("/");

type Lienzo = { page: PDFPage; f: PDFFont; b: PDFFont; y: number };

function texto(l: Lienzo, s: string, x: number, size: number, o: { bold?: boolean; color?: ReturnType<typeof rgb>; ancho?: number; derecha?: boolean } = {}) {
  const font = o.bold ? l.b : l.f;
  let t = limpio(s);
  if (o.ancho) {
    while (t.length > 3 && font.widthOfTextAtSize(t, size) > o.ancho) t = `${t.slice(0, -2)}…`;
  }
  const w = font.widthOfTextAtSize(t, size);
  l.page.drawText(t, { x: o.derecha ? x - w : x, y: l.y, size, font, color: o.color ?? TINTA });
}

function parrafo(l: Lienzo, s: string, x: number, ancho: number, size: number, color = GRIS) {
  const palabras = limpio(s).split(" ");
  let linea = "";
  for (const p of palabras) {
    const prueba = linea ? `${linea} ${p}` : p;
    if (l.f.widthOfTextAtSize(prueba, size) > ancho && linea) {
      texto(l, linea, x, size, { color });
      l.y -= size + 3;
      linea = p;
    } else linea = prueba;
  }
  if (linea) {
    texto(l, linea, x, size, { color });
    l.y -= size + 3;
  }
}

const X0 = 48;
const X1 = 547;

function encabezado(l: Lienzo, titulo: string, sub: string) {
  l.page.drawRectangle({ x: 0, y: 770, width: 595.28, height: 72, color: VERDE });
  l.y = 808;
  texto(l, titulo, X0, 17, { bold: true, color: rgb(1, 1, 1) });
  l.y = 788;
  texto(l, sub, X0, 10, { color: rgb(0.8, 0.95, 0.88) });
  l.y = 808;
  texto(l, "calcular.ar", X1, 10, { bold: true, color: rgb(1, 1, 1), derecha: true });
  l.y = 740;
}

function partes(l: Lienzo, p: Partes, filas: [string, string][]) {
  const col = (X1 - X0) / 2;
  const izq: [string, string][] = [
    ["Empleador/a", p.empleador],
    ["CUIT / CUIL", p.cuit ?? "—"],
    ["Trabajador/a", p.trabajadora],
    ["CUIL", p.cuil ?? "—"],
  ];
  const der: [string, string][] = [["Fecha de ingreso", fecha(p.fechaIngreso)], ...filas];
  const yIni = l.y;
  for (const [k, v] of izq) {
    texto(l, k.toUpperCase(), X0, 7, { color: GRIS });
    l.y -= 11;
    texto(l, v, X0, 10.5, { bold: true, ancho: col - 16 });
    l.y -= 17;
  }
  const yIzq = l.y;
  l.y = yIni;
  for (const [k, v] of der) {
    texto(l, k.toUpperCase(), X0 + col, 7, { color: GRIS });
    l.y -= 11;
    texto(l, v, X0 + col, 10.5, { bold: true, ancho: col });
    l.y -= 17;
  }
  l.y = Math.min(yIzq, l.y) - 4;
  l.page.drawLine({ start: { x: X0, y: l.y }, end: { x: X1, y: l.y }, thickness: 0.6, color: LINEA });
  l.y -= 22;
}

function tabla(l: Lienzo, conceptos: Concepto[], total: number, rotuloTotal: string) {
  texto(l, "CONCEPTO", X0, 7.5, { color: GRIS, bold: true });
  texto(l, "IMPORTE", X1, 7.5, { color: GRIS, bold: true, derecha: true });
  l.y -= 8;
  l.page.drawLine({ start: { x: X0, y: l.y }, end: { x: X1, y: l.y }, thickness: 0.6, color: LINEA });
  l.y -= 16;
  for (const c of conceptos) {
    texto(l, c.concepto, X0, 10.5, { bold: true });
    texto(l, pesos(c.importe), X1, 10.5, { derecha: true });
    l.y -= 12;
    texto(l, c.detalle, X0, 8.5, { color: GRIS, ancho: 380 });
    l.y -= 18;
  }
  l.y -= 16;
  l.page.drawRectangle({ x: X0, y: l.y - 14, width: X1 - X0, height: 36, color: FONDO });
  l.y -= 1;
  texto(l, rotuloTotal, X0 + 12, 11, { bold: true, color: VERDE });
  texto(l, pesos(total), X1 - 12, 15, { bold: true, color: VERDE, derecha: true });
  l.y -= 44;
}

function firmas(l: Lienzo, leyenda: string) {
  texto(l, leyenda, X0, 9, { color: GRIS });
  l.y -= 52;
  const w = 200;
  for (const [x, t] of [[X0, "Firma del trabajador/a"], [X1 - w, "Firma del empleador/a"]] as const) {
    l.page.drawLine({ start: { x, y: l.y }, end: { x: x + w, y: l.y }, thickness: 0.6, color: TINTA });
    l.y -= 12;
    texto(l, t, x + w / 2 - l.f.widthOfTextAtSize(t, 8.5) / 2, 8.5, { color: GRIS });
    l.y += 12;
  }
  l.y -= 46;
}

async function lienzo(): Promise<{ doc: PDFDocument; l: Lienzo }> {
  const doc = await PDFDocument.create();
  doc.setProducer("calcular.ar");
  doc.setCreator("calcular.ar · Liquidador de casas particulares");
  const page = doc.addPage([595.28, 841.89]);
  const f = await doc.embedFont(StandardFonts.Helvetica);
  const b = await doc.embedFont(StandardFonts.HelveticaBold);
  return { doc, l: { page, f, b, y: 0 } };
}

export async function pdfRecibo(r: ReciboMes, p: Partes): Promise<Uint8Array> {
  const { doc, l } = await lienzo();
  doc.setTitle(`Recibo de sueldo ${r.periodoTexto} - ${limpio(p.trabajadora)}`);
  encabezado(l, "Recibo de sueldo", `Personal de casas particulares (Ley 26.844) · Período: ${r.periodoTexto}`);
  partes(l, p, [
    ["Categoría", r.categoria],
    ["Modalidad y jornada", `${r.modalidadTexto} · ${r.horasMensuales.toLocaleString("es-AR")} h al mes`],
    ["Antigüedad computada", `${r.aniosAntiguedad} ${r.aniosAntiguedad === 1 ? "año" : "años"}`],
  ]);
  tabla(l, r.conceptos, r.total, "Total a cobrar");
  firmas(l, `Recibí conforme la suma de ${pesos(r.total)} en concepto de haberes de ${r.periodoTexto}.`);

  texto(l, "LO QUE EL EMPLEADOR LE PAGA A ARCA (NO SE DESCUENTA DEL SUELDO)", X0, 7.5, { bold: true, color: GRIS });
  l.y -= 16;
  const ap: [string, number | null][] = [["Obra social", r.aportes.obraSocial], ["Jubilación (SIPA)", r.aportes.sipa], ["ART", r.aportes.art]];
  for (const [k, v] of ap) {
    if (v === null) continue;
    texto(l, k, X0, 9.5);
    texto(l, pesos(v), X1, 9.5, { derecha: true });
    l.y -= 14;
  }
  texto(l, `Total a ARCA · vence el ${r.aportes.venceTexto}`, X0, 9.5, { bold: true });
  texto(l, pesos(r.aportes.total), X1, 9.5, { bold: true, derecha: true });
  l.y -= 26;

  for (const a of r.avisos) parrafo(l, `• ${a}`, X0, X1 - X0, 8.5);
  l.y -= 6;
  parrafo(
    l,
    `Escala: ${r.escala.norma}, ${r.escala.anexo} (${r.escala.mes}). Aportes: tabla de ARCA de ${r.aportes.tablaDe}, ${r.aportes.rango.toLowerCase()}. Desde la Ley 27.802 el recibo también se emite en el sistema de ARCA: estos son los importes para cargarlo. Imprimilo por duplicado: cada parte se queda con una copia firmada.`,
    X0,
    X1 - X0,
    7.5,
  );
  return doc.save();
}

export async function pdfLiquidacionFinal(lf: LiquidacionFinal, p: Partes): Promise<Uint8Array> {
  const { doc, l } = await lienzo();
  doc.setTitle(`Liquidación final - ${limpio(p.trabajadora)}`);
  const motivo = { despido: "Despido sin causa", renuncia: "Renuncia", "mutuo-acuerdo": "Mutuo acuerdo" }[lf.motivo];
  encabezado(l, "Liquidación final", `Personal de casas particulares (Ley 26.844) · Egreso: ${fecha(lf.egreso)}`);
  partes(l, p, [
    ["Motivo", motivo],
    ["Sueldo de referencia", pesos(lf.sueldoBase)],
  ]);
  tabla(l, lf.conceptos, lf.total, "Total de la liquidación");
  firmas(l, `Recibí conforme la suma de ${pesos(lf.total)} en concepto de liquidación final.`);
  for (const a of lf.avisos) parrafo(l, `• ${a}`, X0, X1 - X0, 8.5);
  l.y -= 6;
  parrafo(l, "Importes brutos sobre el sueldo del mes del egreso: el acordado o, si es menor, el mínimo de la escala oficial vigente.", X0, X1 - X0, 7.5);
  return doc.save();
}
