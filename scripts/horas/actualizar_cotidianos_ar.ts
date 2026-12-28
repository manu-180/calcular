// Refresca src/lib/horas/cotidianos-ar.json: los precios oficiales de «¿Cuántas horas de trabajo te
// cuesta?» en calcular.ar.
//   npx tsx scripts/horas/actualizar_cotidianos_ar.ts             lee todo (la ronda mensual)
//   npx tsx scripts/horas/actualizar_cotidianos_ar.ts --si-toca   lee solo lo que puede tener un dato nuevo y
//                                                                 escribe solo si lo tiene (datos-vivos, cada día).
//                                                                 Sale 2 si una fuente falla y algo vence en 10 días.
//
// - INDEC: la planilla de precios promedio (hoja GBA), una fila por ítem. Hasta nov 2026 se leía la API de
//   series de datos.gob.ar, que empezó a devolver estas series con las fechas corridas (sep 2026 como 2020-07).
// - Nafta: el CSV de precios vigentes de la Secretaría de Energía; mediana de las estaciones de la Ciudad
//   que informaron precio en los últimos 30 días, o en 60 si no llegan a MINIMO_ESTACIONES.
// - Un pedido que falla conserva el precio anterior con su fecha vieja: el vencimiento lo saca solo.
// - Un salto de más del 35 % contra el valor anterior aborta ese ítem (casi siempre es la fuente que
//   cambió de significado, no un precio real).
import http from "node:http";
import https from "node:https";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as XLSX from "xlsx";
import { hoyAR } from "../../src/lib/hoy";
import {
  CATALOGO_SURTIDOR,
  DIAS_RELECTURA_NAFTA,
  DIAS_VIGENCIA_NAFTA,
  HOJA_INDEC,
  finDeVigenciaPeriodo,
  ITEMS_COTIDIANOS,
  MINIMO_ESTACIONES,
  PLANILLA_INDEC,
  PRODUCTO_SURTIDOR,
  PROVINCIA_SURTIDOR,
  sumarDias,
  VENTANAS_SURTIDOR,
  type ArchivoCotidianos,
  type PrecioIndec,
  type PrecioNafta,
} from "../../src/lib/horas-ar/catalogo";

const ARCHIVO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/lib/horas/cotidianos-ar.json");
const SALTO_MAX = 0.35;
const hoy = hoyAR();
const SI_TOCA = process.argv.includes("--si-toca");
const DIAS_AVISO = 10;

// El INDEC publica los precios del mes M con el IPC, a mediados de M + 1.
function periodoEsperado(): string {
  const [a, m, d] = hoy.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 - (d >= 12 ? 1 : 2), 1)).toISOString().slice(0, 7);
}
const periodoMasViejo = (indec: Readonly<Record<string, PrecioIndec>>) => Object.values(indec).map((p) => p.periodo).sort()[0] ?? "0000-00";

// Varios .gob.ar sirven la cadena de certificados incompleta: se reintenta sin verificar TLS, como
// src/lib/datos-vivos.ts. El contenido igual se valida con bandas.
function bajar(url: string, inseguro = false, saltos = 4): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith("http://") ? http : https;
    const req = mod.get(url, { headers: { "User-Agent": "calcular.ar/horas", Accept: "*/*" }, rejectUnauthorized: !inseguro, timeout: 120_000 }, (res) => {
      const s = res.statusCode ?? 0;
      if (s >= 301 && s <= 308 && res.headers.location && saltos > 0) {
        res.resume();
        bajar(new URL(res.headers.location, url).toString(), inseguro, saltos - 1).then(resolve, reject);
        return;
      }
      if (s !== 200) {
        res.resume();
        reject(new Error(`HTTP ${s} en ${url}`));
        return;
      }
      const partes: Buffer[] = [];
      res.on("data", (d: Buffer) => partes.push(d));
      res.on("end", () => resolve(Buffer.concat(partes)));
      res.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error(`timeout en ${url}`)));
    req.on("error", reject);
  });
}

async function bajarConReintento(url: string): Promise<Buffer> {
  let ultimo: unknown;
  for (let i = 0; i < 3; i++) {
    try {
      return await bajar(url, i > 0);
    } catch (err) {
      ultimo = err;
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
    }
  }
  throw ultimo;
}

function leerAnterior(): ArchivoCotidianos {
  try {
    return JSON.parse(readFileSync(ARCHIVO, "utf8")) as ArchivoCotidianos;
  } catch {
    return { version: 1, actualizadoEl: "", indec: {}, nafta: null };
  }
}

function saltoRaro(nuevo: number, viejo: number | undefined): boolean {
  return viejo !== undefined && viejo > 0 && Math.abs(nuevo / viejo - 1) > SALTO_MAX;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// Fila 3: el año en la primera columna de cada año («Año 2017» hasta 2024, después el número solo).
// Fila 4: el nombre del mes. Se arma el período de cada columna con eso, sin fijar posiciones.
function preciosPlanilla(buf: Buffer): Map<string, { monto: number; periodo: string }> {
  const libro = XLSX.read(buf, { type: "buffer" });
  const hoja = libro.Sheets[HOJA_INDEC];
  if (!hoja) throw new Error(`la planilla no trae la hoja ${HOJA_INDEC}`);
  const filas = XLSX.utils.sheet_to_json<(string | number | null)[]>(hoja, { header: 1, raw: true, defval: null });
  const anios = filas[2] ?? [];
  const meses = filas[3] ?? [];
  const periodos: (string | null)[] = [];
  let anio: number | null = null;
  for (let c = 0; c < meses.length; c++) {
    const a = anios[c];
    if (typeof a === "number") anio = a;
    else if (typeof a === "string" && /\d{4}/.test(a)) anio = Number(a.match(/\d{4}/)![0]);
    const m = MESES.indexOf(String(meses[c] ?? "").trim().toLowerCase());
    periodos[c] = anio && m >= 0 ? `${anio}-${String(m + 1).padStart(2, "0")}` : null;
  }
  const precios = new Map<string, { monto: number; periodo: string }>();
  for (const fila of filas.slice(4)) {
    const nombre = typeof fila[0] === "string" ? fila[0].trim() : "";
    if (!nombre) continue;
    for (let c = fila.length - 1; c >= 0; c--) {
      const v = fila[c];
      if (typeof v === "number" && v > 0 && periodos[c]) {
        precios.set(nombre, { monto: Math.round(v * 100) / 100, periodo: periodos[c]! });
        break;
      }
    }
  }
  return precios;
}

// CSV con comillas (la última columna es un GeoJSON con comas adentro).
function filasCsv(texto: string): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = "";
  let comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ",") {
      fila.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = "";
    } else campo += c;
  }
  if (campo || fila.length) {
    fila.push(campo);
    filas.push(fila);
  }
  return filas;
}

function mediana(v: number[]): number {
  const o = [...v].sort((a, b) => a - b);
  const m = o.length >> 1;
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}

async function urlSurtidor(): Promise<string> {
  const catalogo = JSON.parse((await bajarConReintento(CATALOGO_SURTIDOR)).toString("utf8")) as {
    result?: { resources?: { format?: string; name?: string; url?: string }[] };
  };
  const csv = (catalogo.result?.resources ?? []).find((r) => /csv/i.test(r.format ?? "") && !/hist[oó]ric/i.test(r.name ?? ""));
  if (!csv?.url?.startsWith("https://datos.energia.gob.ar/")) throw new Error("el catálogo de Energía no lista el CSV de precios vigentes");
  return csv.url;
}

async function leerNafta(): Promise<PrecioNafta> {
  const [cabeza, ...resto] = filasCsv((await bajarConReintento(await urlSurtidor())).toString("utf8").replace(/^﻿/, ""));
  const col = (n: string) => {
    const i = cabeza.indexOf(n);
    if (i < 0) throw new Error(`el CSV de surtidores no trae la columna ${n}`);
    return i;
  };
  const [cProv, cProd, cHorario, cPrecio, cFecha] = ["provincia", "producto", "tipohorario", "precio", "fecha_vigencia"].map(col);
  const informadas: { fecha: string; precio: number }[] = [];
  for (const f of resto) {
    if (f[cProv] !== PROVINCIA_SURTIDOR || f[cProd] !== PRODUCTO_SURTIDOR || f[cHorario] !== "Diurno") continue;
    const fecha = (f[cFecha] ?? "").slice(0, 10);
    const precio = Number(f[cPrecio]);
    if (/^\d{4}-\d{2}-\d{2}$/.test(fecha) && fecha <= hoy && precio > 0) informadas.push({ fecha, precio });
  }
  const porVentana = VENTANAS_SURTIDOR.map((dias) => informadas.filter((i) => i.fecha >= sumarDias(hoy, -dias)));
  const usadas = porVentana.find((v) => v.length >= MINIMO_ESTACIONES);
  if (!usadas) throw new Error(`solo ${porVentana.at(-1)!.length} estaciones de la Ciudad informaron en ${VENTANAS_SURTIDOR.at(-1)} días`);
  const monto = Math.round(mediana(usadas.map((i) => i.precio)) * 100) / 100;
  if (monto < 300 || monto > 30_000) throw new Error(`la mediana dio ${monto} por litro, fuera de banda`);
  return { monto, consultadoEl: hoy, estaciones: usadas.length, desde: usadas.map((i) => i.fecha).sort()[0] };
}

async function main() {
  const anterior = leerAnterior();
  const tocaIndec = !SI_TOCA || periodoMasViejo(anterior.indec) < periodoEsperado();
  const tocaNafta = !SI_TOCA || !anterior.nafta || hoy >= sumarDias(anterior.nafta.consultadoEl, DIAS_RELECTURA_NAFTA);
  if (!tocaIndec && !tocaNafta) {
    console.log(`OK   nada que releer: INDEC de ${periodoMasViejo(anterior.indec)} y nafta leída el ${anterior.nafta!.consultadoEl}`);
    return;
  }
  const indec: Record<string, PrecioIndec> = { ...anterior.indec };
  let fallas = 0;
  let planilla: Map<string, { monto: number; periodo: string }> | null = null;
  if (tocaIndec) {
    try {
      planilla = preciosPlanilla(await bajarConReintento(PLANILLA_INDEC));
    } catch (err) {
      console.log(`⚠️  planilla del INDEC: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  for (const item of tocaIndec ? ITEMS_COTIDIANOS : []) {
    if (item.fuente !== "indec" || !item.serie || !item.variedad) continue;
    try {
      if (!planilla) throw new Error("no se pudo leer la planilla");
      const leido = planilla.get(item.variedad);
      if (!leido) throw new Error(`la planilla no trae la fila «${item.variedad}»`);
      const { monto, periodo } = leido;
      if (finDeVigenciaPeriodo(periodo) < hoy) throw new Error(`la planilla trae hasta ${periodo}: está atrasada`);
      const viejo = anterior.indec[item.id];
      if (viejo && periodo < viejo.periodo) throw new Error(`la planilla trae ${periodo}, más viejo que el guardado (${viejo.periodo})`);
      if (saltoRaro(monto, viejo?.monto) && periodo !== viejo?.periodo) {
        const meses = (Number(periodo.slice(0, 4)) - Number(viejo!.periodo.slice(0, 4))) * 12 + Number(periodo.slice(5)) - Number(viejo!.periodo.slice(5));
        if (meses <= 2) throw new Error(`salto de ${viejo!.monto} a ${monto} en ${meses} meses`);
      }
      indec[item.id] = { monto, periodo, serie: item.serie, consultadoEl: hoy };
      console.log(`OK   ${item.id}: $${monto} (${periodo})`);
    } catch (err) {
      fallas++;
      console.log(`⚠️  ${item.id}: ${err instanceof Error ? err.message : String(err)}; queda el anterior`);
    }
  }
  let nafta = anterior.nafta;
  if (tocaNafta) {
    try {
      const n = await leerNafta();
      if (saltoRaro(n.monto, anterior.nafta?.monto)) throw new Error(`salto de ${anterior.nafta?.monto} a ${n.monto}`);
      nafta = n;
      console.log(`OK   nafta: $${n.monto} por litro, mediana de ${n.estaciones} estaciones (desde ${n.desde})`);
    } catch (err) {
      fallas++;
      console.log(`⚠️  nafta: ${err instanceof Error ? err.message : String(err)}; queda el anterior`);
    }
  }
  const vence = [finDeVigenciaPeriodo(periodoMasViejo(indec)), nafta ? sumarDias(nafta.consultadoEl, DIAS_VIGENCIA_NAFTA) : hoy].sort()[0];
  if (SI_TOCA && fallas && vence <= sumarDias(hoy, DIAS_AVISO)) process.exitCode = 2;
  const nuevo =
    nafta?.consultadoEl !== anterior.nafta?.consultadoEl ||
    Object.entries(indec).some(([id, p]) => p.periodo !== anterior.indec[id]?.periodo || p.monto !== anterior.indec[id]?.monto);
  if (SI_TOCA && !nuevo) {
    console.log("⏳ las fuentes todavía no tienen nada más nuevo: no se escribe");
    return;
  }
  const salida: ArchivoCotidianos = { version: 1, actualizadoEl: hoy, indec, nafta };
  writeFileSync(ARCHIVO, `${JSON.stringify(salida, null, 2)}\n`);
  console.log(`${fallas ? "FALLAS" : "TODO OK"}: escrito ${path.relative(process.cwd(), ARCHIVO)}`);
  if (fallas && !Object.keys(indec).length) process.exit(1);
}

main().catch((err) => {
  console.error("❌", err);
  process.exit(1);
});
