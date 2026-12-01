// Verifica el PACK DEL EMPLEADOR (scripts/gen_pack_empleador.ts) abriendo los .xlsx que se entregan
// y evaluando sus fórmulas con HyperFormula, contra los motores del sitio:
//   · Recibo      → calcularComercio / calcularUocra / calcularCamioneros / calcularCasasParticulares
//   · Aguinaldo   → calcularAguinaldoComercio / calcularAguinaldo
//   · Liquidación → calcularIndemnizacion (LCT) / calcularDespidoCasas (Ley 26.844) / réplica UOCRA
// Además: el neto en letras, el duplicado igual al original y que src/lib/pack.ts apunte a los
// archivos que genera el script.
//
// Correr: TSX_DISABLE_CACHE=1 npx tsx scripts/check_pack_empleador.ts

import path from "node:path";
import { existsSync } from "node:fs";
import { abrirLibro, type LibroEvaluable } from "./evaluar_xlsx";
import {
  AGUINALDO,
  ARCHIVO_PACK,
  CONVENIOS_PACK,
  DATOS,
  HOJAS_PACK,
  LIQ,
  RECIBO,
  generarPack,
  mesCamionerosPack,
  mesCasasPack,
  mesComercioPack,
  mesUocraPack,
  netoEnLetras,
  serial,
  type ConvenioPack,
} from "./gen_pack_empleador";
import { CATEGORIAS_COMERCIO } from "../src/data/convenios/comercio";
import { CATEGORIAS_UOCRA, ZONAS_UOCRA } from "../src/data/convenios/uocra";
import { CATEGORIAS_CAMIONEROS } from "../src/data/convenios/camioneros";
import { escalaDe } from "../src/data/casas-particulares";
import { calcularAguinaldoComercio, calcularCamioneros, calcularComercio, calcularUocra } from "../src/lib/convenios";
import { calcularCasasParticulares } from "../src/lib/casas-particulares";
import { calcularAguinaldo } from "../src/lib/aguinaldo";
import { calcularIndemnizacion } from "../src/lib/indemnizacion";
import { calcularDespidoCasas } from "../src/lib/despido-casas-particulares";
import { diasDelMesTrabajados, sacProporcional } from "../src/lib/liquidacion";
import { diasPorAntiguedad } from "../src/lib/vacaciones";
import { PACKS, firmaOferta, firmaOfertaValida, habilitaPack, ofertaDelPago, ofertaVigente, packDelPago, precioOferta } from "../src/lib/pack";
import { PRODUCTOS, metadataPreferencia, pagoAprobado, type MpPayment } from "../src/lib/mp";
import { marcaPack, marcaPago, registrarDevolucionPack, registrarPack, registrarVenta } from "../src/lib/mp-webhook";

let fallas = 0;
let oks = 0;
function check(nombre: string, cond: boolean, detalle?: unknown) {
  if (cond) oks++;
  else {
    fallas++;
    console.error(`FAIL ${nombre}`, detalle ?? "");
  }
}
const cerca = (a: number, b: number, tol = 0.02) => Math.abs(a - b) <= tol;

const Dh = HOJAS_PACK.datos;
const Rh = HOJAS_PACK.recibo;
const Ah = HOJAS_PACK.aguinaldo;
const Lh = HOJAS_PACK.liquidacion;

function mesISO(conv: ConvenioPack): { anio: number; mes: number; id: string } {
  if (conv === "comercio") return mesComercioPack();
  if (conv === "uocra") return mesUocraPack();
  if (conv === "camioneros") return mesCamionerosPack();
  const m = mesCasasPack();
  const [anio, mes] = m.id.split("-").map(Number);
  return { anio, mes, id: m.id };
}

/** Ingreso que deja exactamente `anios` años completos al cierre del mes liquidado. */
function ingresoPara(conv: ConvenioPack, anios: number): string {
  const { anio, mes } = mesISO(conv);
  return `${anio - anios}-${String(mes).padStart(2, "0")}-01`;
}

function letrasOk(libro: LibroEvaluable, caso: string) {
  const neto = libro.numero(Rh, RECIBO.neto);
  check(`${caso}: neto en letras`, libro.valor(Rh, RECIBO.letras) === netoEnLetras(neto), { hoja: libro.valor(Rh, RECIBO.letras), esperado: netoEnLetras(neto) });
  check(`${caso}: duplicado = original`, cerca(libro.numero(Rh, RECIBO.duplicadoNeto), neto, 0.001), { dup: libro.numero(Rh, RECIBO.duplicadoNeto), neto });
}

function recibo(libro: LibroEvaluable) {
  return {
    rem: libro.numero(Rh, RECIBO.totalRem),
    noRem: libro.numero(Rh, RECIBO.totalNoRem),
    desc: libro.numero(Rh, RECIBO.totalDesc),
    neto: libro.numero(Rh, RECIBO.neto),
  };
}

// ─── Recibos contra los motores ──────────────────────────────────────────────

function recibosComercio(libro: LibroEvaluable) {
  const { id } = mesISO("comercio");
  for (const cat of CATEGORIAS_COMERCIO) {
    for (const anios of [0, 3, 12]) {
      for (const pres of [true, false]) {
        libro.cargar(Dh, { [DATOS.categoria]: cat.nombre, [DATOS.ingreso]: serial(ingresoPara("comercio", anios)), [DATOS.extra1]: pres ? "Sí" : "No" });
        const caso = `comercio ${cat.id} ${anios}a ${pres ? "con" : "sin"} presentismo`;
        check(`${caso}: años`, libro.numero(Dh, DATOS.anios) === anios, libro.numero(Dh, DATOS.anios));
        const e = calcularComercio({ mesId: id, categoriaId: cat.id, aniosAntiguedad: anios, jornadaFactor: 1, conPresentismo: pres })!;
        const r = recibo(libro);
        check(`${caso}: remunerativo`, cerca(r.rem, e.totalRemunerativo), [r.rem, e.totalRemunerativo]);
        check(`${caso}: no remunerativo`, cerca(r.noRem, e.totalNoRemunerativo), [r.noRem, e.totalNoRemunerativo]);
        check(`${caso}: descuentos`, cerca(r.desc, e.descuentos), [r.desc, e.descuentos]);
        check(`${caso}: neto`, cerca(r.neto, e.neto), [r.neto, e.neto]);
        if (anios === 3) letrasOk(libro, caso);
      }
    }
  }
}

function recibosUocra(libro: LibroEvaluable) {
  const { id } = mesISO("uocra");
  for (const cat of CATEGORIAS_UOCRA) {
    for (const zona of ZONAS_UOCRA) {
      for (const [horas, asis, sind] of [[176, true, false], [100.5, false, true]] as const) {
        libro.cargar(Dh, {
          [DATOS.categoria]: cat.nombre,
          [DATOS.extra1]: zona.nombre,
          [DATOS.extra2]: horas,
          [DATOS.extra3]: asis ? "Sí" : "No",
          [DATOS.extra4]: sind ? "Sí" : "No",
        });
        const caso = `uocra ${cat.id} ${zona.id} ${horas}h`;
        const e = calcularUocra({ mesId: id, categoriaId: cat.id, zonaId: zona.id, horasMes: horas, conAsistencia: asis, conAporteSindical: sind })!;
        const r = recibo(libro);
        check(`${caso}: remunerativo`, cerca(r.rem, e.totalRemunerativo), [r.rem, e.totalRemunerativo]);
        check(`${caso}: no remunerativo`, cerca(r.noRem, e.snr), [r.noRem, e.snr]);
        check(`${caso}: descuentos`, cerca(r.desc, e.descuentos), [r.desc, e.descuentos]);
        check(`${caso}: neto`, cerca(r.neto, e.neto), [r.neto, e.neto]);
      }
    }
  }
  letrasOk(libro, "uocra");
}

function recibosCamioneros(libro: LibroEvaluable) {
  const { id } = mesISO("camioneros");
  for (const cat of CATEGORIAS_CAMIONEROS) {
    for (const anios of [0, 7, 25]) {
      libro.cargar(Dh, { [DATOS.categoria]: cat.nombre, [DATOS.ingreso]: serial(ingresoPara("camioneros", anios)) });
      const caso = `camioneros ${cat.id} ${anios}a`;
      const e = calcularCamioneros({ mesId: id, categoriaId: cat.id, aniosAntiguedad: anios })!;
      const r = recibo(libro);
      check(`${caso}: remunerativo`, cerca(r.rem, e.totalRemunerativo), [r.rem, e.totalRemunerativo]);
      check(`${caso}: descuentos`, cerca(r.desc, e.descuentos), [r.desc, e.descuentos]);
      check(`${caso}: neto`, cerca(r.neto, e.neto), [r.neto, e.neto]);
    }
  }
  letrasOk(libro, "camioneros");
}

function recibosCasas(libro: LibroEvaluable) {
  const { id } = mesISO("casas");
  for (const cat of escalaDe(id)) {
    for (const modalidad of ["con-retiro", "sin-retiro"] as const) {
      for (const [horas, zona, anios] of [[48, false, 2], [20, true, 9], [60, false, 0]] as const) {
        const e = calcularCasasParticulares({
          categoriaId: cat.id,
          modalidad,
          horasSemanales: horas,
          zonaDesfavorable: zona,
          horasExtrasComunes: 0,
          horasExtrasFinDeSemana: 0,
          mesId: id,
          aniosAntiguedad: anios,
        });
        if (!e) continue;
        libro.cargar(Dh, {
          [DATOS.categoria]: cat.nombre,
          [DATOS.extra1]: modalidad === "con-retiro" ? "Con retiro" : "Sin retiro",
          [DATOS.extra2]: horas,
          [DATOS.extra3]: zona ? "Sí" : "No",
          [DATOS.ingreso]: serial(ingresoPara("casas", anios)),
        });
        const caso = `casas ${cat.id} ${modalidad} ${horas}h ${anios}a`;
        const r = recibo(libro);
        check(`${caso}: bruto`, cerca(r.rem, e.total), [r.rem, e.total]);
        check(`${caso}: neto sin aportes retenidos`, cerca(r.neto, e.total), [r.neto, e.total]);
      }
    }
  }
  letrasOk(libro, "casas");
}

// ─── Aguinaldo ───────────────────────────────────────────────────────────────

function aguinaldo(libro: LibroEvaluable, conv: ConvenioPack) {
  const casos: { ingreso: string; egreso: string | null; semestre: "Primero (enero a junio)" | "Segundo (julio a diciembre)"; anio: number }[] = [
    { ingreso: "2019-02-11", egreso: null, semestre: "Segundo (julio a diciembre)", anio: 2026 },
    { ingreso: "2026-08-20", egreso: null, semestre: "Segundo (julio a diciembre)", anio: 2026 },
    { ingreso: "2020-01-01", egreso: "2026-04-17", semestre: "Primero (enero a junio)", anio: 2026 },
  ];
  for (const c of casos) {
    libro.cargar(Dh, { [DATOS.ingreso]: serial(c.ingreso), [DATOS.categoria]: libro.valor(Dh, DATOS.categoria) as string });
    libro.cargar(Ah, { [AGUINALDO.anio]: c.anio, [AGUINALDO.semestre]: c.semestre, [AGUINALDO.egreso]: c.egreso ? serial(c.egreso) : null });
    const seg = c.semestre.startsWith("Segundo");
    const sem = { id: seg ? "segundo" : "primero", etiqueta: "", periodo: "", inicioISO: `${c.anio}-${seg ? "07-01" : "01-01"}`, finISO: `${c.anio}-${seg ? "12-31" : "06-30"}` } as Parameters<typeof calcularAguinaldo>[0]["semestre"];
    const rem = libro.numero(Rh, RECIBO.totalRem);
    const general = calcularAguinaldo({ mejorSueldo: rem, semestre: sem, ingresoISO: c.ingreso, egresoISO: c.egreso ?? undefined });
    const caso = `${conv} aguinaldo ${c.ingreso}→${c.egreso ?? "sigue"}`;
    check(`${caso}: días trabajados`, libro.numero(Ah, AGUINALDO.diasTrabajados) === general.diasTrabajados, [libro.numero(Ah, AGUINALDO.diasTrabajados), general.diasTrabajados]);
    const bruto = libro.numero(Ah, AGUINALDO.sacBruto);
    const neto = libro.numero(Ah, AGUINALDO.sacNeto);
    if (conv === "comercio") {
      const { id } = mesISO("comercio");
      const cat = CATEGORIAS_COMERCIO.find((x) => x.nombre === libro.valor(Dh, DATOS.categoria))!;
      const anios = libro.numero(Dh, DATOS.anios);
      const pres = libro.valor(Dh, DATOS.extra1) === "Sí";
      const mes = calcularComercio({ mesId: id, categoriaId: cat.id, aniosAntiguedad: anios, jornadaFactor: 1, conPresentismo: pres })!;
      const e = calcularAguinaldoComercio(mes, general.diasTrabajados / general.diasTotales);
      check(`${caso}: bruto`, cerca(bruto, e.sacBruto), [bruto, e.sacBruto]);
      check(`${caso}: neto`, cerca(neto, e.sacNeto), [neto, e.sacNeto]);
    } else if (conv === "casas") {
      check(`${caso}: bruto`, cerca(bruto, general.bruto), [bruto, general.bruto]);
    } else {
      check(`${caso}: bruto`, cerca(bruto, general.bruto), [bruto, general.bruto]);
      check(`${caso}: neto`, cerca(neto, general.netoEstimado), [neto, general.netoEstimado]);
    }
  }
}

// ─── Liquidación final ───────────────────────────────────────────────────────

const FECHAS: [string, string][] = [
  ["2019-03-31", "2026-11-15"],
  ["2021-05-10", "2026-05-31"],
  ["2026-02-01", "2026-06-20"],
  ["2020-08-31", "2026-02-28"],
  ["2016-11-30", "2026-12-07"],
  ["2025-07-14", "2026-10-14"],
  ["2021-10-15", "2026-10-15"],
  ["2024-01-31", "2026-03-31"],
];

function cargarLiq(libro: LibroEvaluable, ingreso: string, egreso: string, motivo: string, preaviso: "Sí" | "No", mr: number) {
  libro.cargar(Dh, { [DATOS.ingreso]: serial(ingreso) });
  libro.cargar(Lh, { [LIQ.egreso]: serial(egreso), [LIQ.motivo]: motivo, [LIQ.preaviso]: preaviso, [LIQ.remuneracion]: mr, [LIQ.gozados]: 0 });
}

function liquidacionLct(libro: LibroEvaluable, conv: ConvenioPack) {
  const mr = 1_234_567.89;
  for (const [ingreso, egreso] of FECHAS) {
    for (const preaviso of ["No", "Sí"] as const) {
      cargarLiq(libro, ingreso, egreso, "Despido sin causa", preaviso, mr);
      const e = calcularIndemnizacion({ ingresoISO: ingreso, despidoISO: egreso, mejorRemuneracion: mr, preavisoOtorgado: preaviso === "Sí" })!;
      const caso = `${conv} despido ${ingreso}→${egreso} preaviso ${preaviso}`;
      const haberes = (mr / 30) * diasDelMesTrabajados(ingreso, egreso);
      const n = (ref: string) => libro.numero(Lh, ref);
      check(`${caso}: días del mes`, cerca(n(LIQ.haberesMes), haberes), [n(LIQ.haberesMes), haberes]);
      check(`${caso}: art. 245`, cerca(n(LIQ.indemnizacion), e.indemnizacionAntiguedad), [n(LIQ.indemnizacion), e.indemnizacionAntiguedad]);
      check(`${caso}: preaviso`, cerca(n(LIQ.preavisoImporte), e.preaviso?.monto ?? 0), [n(LIQ.preavisoImporte), e.preaviso]);
      check(`${caso}: integración`, cerca(n(LIQ.integracion), e.integracion?.monto ?? 0), [n(LIQ.integracion), e.integracion]);
      check(`${caso}: SAC`, cerca(n(LIQ.sac), e.sacProporcional.monto), [n(LIQ.sac), e.sacProporcional]);
      check(`${caso}: vacaciones`, cerca(n(LIQ.vacaciones), e.vacaciones.monto), [n(LIQ.vacaciones), e.vacaciones]);
      check(`${caso}: total`, cerca(n(LIQ.total), Math.round((haberes + e.totalGeneral) * 100) / 100, 0.02), [n(LIQ.total), haberes + e.totalGeneral]);
    }
    cargarLiq(libro, ingreso, egreso, "Renuncia", "No", mr);
    const e = calcularIndemnizacion({ ingresoISO: ingreso, despidoISO: egreso, mejorRemuneracion: mr, preavisoOtorgado: true })!;
    const esperado = (mr / 30) * diasDelMesTrabajados(ingreso, egreso) + e.totalLiquidacionFinal;
    check(`${conv} renuncia ${ingreso}→${egreso}: total`, cerca(libro.numero(Lh, LIQ.total), Math.round(esperado * 100) / 100), [libro.numero(Lh, LIQ.total), esperado]);
  }
  // Tope de convenio: base = max(tope, 67 % del sueldo).
  cargarLiq(libro, "2018-01-10", "2026-11-15", "Despido sin causa", "Sí", mr);
  libro.cargar(Lh, { [LIQ.tope]: 500_000 });
  const conTope = calcularIndemnizacion({ ingresoISO: "2018-01-10", despidoISO: "2026-11-15", mejorRemuneracion: mr, preavisoOtorgado: true, topeCCT: 500_000 })!;
  check(`${conv} tope art. 245`, cerca(libro.numero(Lh, LIQ.indemnizacion), conTope.indemnizacionAntiguedad), [libro.numero(Lh, LIQ.indemnizacion), conTope.indemnizacionAntiguedad]);
  libro.cargar(Lh, { [LIQ.tope]: null });
}

function liquidacionCasas(libro: LibroEvaluable) {
  const mr = 650_000;
  for (const [ingreso, egreso] of FECHAS.filter(([, eg]) => eg >= "2026-03-06")) {
    cargarLiq(libro, ingreso, egreso, "Despido sin causa", "No", mr);
    const e = calcularDespidoCasas({ sueldoMensual: mr, ingresoISO: ingreso, egresoISO: egreso, modalidad: "con-retiro" });
    const caso = `casas despido ${ingreso}→${egreso}`;
    check(`${caso}: total`, cerca(libro.numero(Lh, LIQ.total), e.totalACobrar), [libro.numero(Lh, LIQ.total), e.totalACobrar, e]);
    check(`${caso}: art. 48`, cerca(libro.numero(Lh, LIQ.indemnizacion), e.antiguedad.importe), [libro.numero(Lh, LIQ.indemnizacion), e.antiguedad]);
    cargarLiq(libro, ingreso, egreso, "Renuncia", "No", mr);
    const renuncia = e.sueldoDelMes + e.sac.importe + e.vacaciones.importe;
    check(`casas renuncia ${ingreso}→${egreso}: total`, cerca(libro.numero(Lh, LIQ.total), renuncia), [libro.numero(Lh, LIQ.total), renuncia]);
  }
}

function liquidacionUocra(libro: LibroEvaluable) {
  libro.cargar(Dh, { [DATOS.categoria]: "Oficial", [DATOS.extra1]: ZONAS_UOCRA[0].nombre, [DATOS.extra2]: 176, [DATOS.extra3]: "Sí" });
  const jornal = libro.numero(Rh, "C15") / 176;
  const mr = 1_500_000;
  for (const [ingreso, egreso] of FECHAS) {
    for (const motivo of ["Renuncia", "Despido sin causa"]) {
      cargarLiq(libro, ingreso, egreso, motivo, "No", mr);
      libro.cargar(Lh, { [LIQ.horasPendientes]: 40, [LIQ.horasJornada]: 8.8 });
      const anio = Number(egreso.slice(0, 4));
      const desdeAnio = ingreso > `${anio}-01-01` ? ingreso : `${anio}-01-01`;
      const diasAnio = (Date.parse(egreso) - Date.parse(desdeAnio)) / 86_400_000 + 1;
      const vacDias = (diasPorAntiguedad(ingreso, anio) * diasAnio) / 365;
      const vac = vacDias * jornal * 8.8;
      const esperado = jornal * 40 + sacProporcional(mr, ingreso, egreso).importe + vac + vac / 12;
      const caso = `uocra ${motivo} ${ingreso}→${egreso}`;
      check(`${caso}: total (sin preaviso ni indemnización)`, cerca(libro.numero(Lh, LIQ.total), Math.round(esperado * 100) / 100), [libro.numero(Lh, LIQ.total), esperado]);
      const meses = Math.max(0, (Number(egreso.slice(0, 4)) - Number(ingreso.slice(0, 4))) * 12 + Number(egreso.slice(5, 7)) - Number(ingreso.slice(5, 7)) - (Number(egreso.slice(8)) < Math.min(Number(ingreso.slice(8)), 31) ? 1 : 0));
      void meses;
    }
  }
  // Sereno: mensual, días del mes y vacaciones a sueldo ÷ 25.
  libro.cargar(Dh, { [DATOS.categoria]: "Sereno" });
  cargarLiq(libro, "2022-05-02", "2026-11-12", "Renuncia", "No", mr);
  const anio = 2026;
  const vac = ((diasPorAntiguedad("2022-05-02", anio) * ((Date.parse("2026-11-12") - Date.parse("2026-01-01")) / 86_400_000 + 1)) / 365) * (mr / 25);
  const esperado = (mr / 30) * 12 + sacProporcional(mr, "2022-05-02", "2026-11-12").importe + vac + vac / 12;
  check("uocra sereno renuncia: total", cerca(libro.numero(Lh, LIQ.total), Math.round(esperado * 100) / 100), [libro.numero(Lh, LIQ.total), esperado]);
}

// ─── Unidades ────────────────────────────────────────────────────────────────

function letrasUnidad() {
  const casos: [number, string][] = [
    [0, "SON PESOS CERO CON 00/100"],
    [1, "SON PESOS UNO CON 00/100"],
    [21_000, "SON PESOS VEINTIÚN MIL CON 00/100"],
    [101_101.5, "SON PESOS CIENTO UN MIL CIENTO UNO CON 50/100"],
    [1_000_000, "SON PESOS UN MILLÓN CON 00/100"],
    [2_521_100.07, "SON PESOS DOS MILLONES QUINIENTOS VEINTIÚN MIL CIEN CON 07/100"],
    [745_316.99, "SON PESOS SETECIENTOS CUARENTA Y CINCO MIL TRESCIENTOS DIECISÉIS CON 99/100"],
  ];
  for (const [n, t] of casos) check(`letras ${n}`, netoEnLetras(n) === t, netoEnLetras(n));
}

function catalogo() {
  for (const [slug, p] of Object.entries(PACKS)) {
    const conv = p!.convenio as ConvenioPack;
    check(`pack ${slug}: archivo`, p!.archivo === ARCHIVO_PACK[conv], [p!.archivo, ARCHIVO_PACK[conv]]);
    const base = PRODUCTOS[slug as keyof typeof PRODUCTOS];
    check(`pack ${slug}: cuesta menos que la mitad de la planilla`, p!.precio < base.precio / 2, [p!.precio, base.precio]);
  }
  check("oferta 14900 → 8900", precioOferta(PRODUCTOS["planilla-comercio"]) === 8900, precioOferta(PRODUCTOS["planilla-comercio"]));
  check("oferta 9900 → 5900", precioOferta(PRODUCTOS["planilla-casas-particulares"]) === 5900);
}

// El cobro: una preferencia con pack vale por la suma; la marca del pack no choca con la de la venta.
function cobro() {
  const uocra = PRODUCTOS["planilla-uocra"];
  const meta = metadataPreferencia(uocra, null, null, { pack: 4900 });
  const pago = (monto: number, extra: Partial<MpPayment> = {}): MpPayment => ({
    id: 123456789,
    status: "approved",
    currency_id: "ARS",
    transaction_amount: monto,
    external_reference: `planilla-uocra:${crypto.randomUUID()}`,
    metadata: meta,
    date_approved: new Date().toISOString(),
    ...extra,
  });
  check("pack: la planilla habilita con la suma", pagoAprobado(pago(19800), uocra));
  check("pack: la planilla NO habilita con el precio solo", !pagoAprobado(pago(14900), uocra));
  check("pack: descarga del pack con la suma", habilitaPack(pago(19800)) && packDelPago(pago(19800))?.convenio === "uocra");
  check("pack: sin pack en metadata no hay descarga del pack", !habilitaPack(pago(14900, { metadata: metadataPreferencia(uocra, null) })));
  check("pack: pendiente no habilita", !habilitaPack(pago(19800, { status: "pending" })));
  const mono = PRODUCTOS["planilla-monotributo"];
  check("pack: un producto sin pack nunca lo entrega", !habilitaPack(pago(14800, { external_reference: `planilla-monotributo:${crypto.randomUUID()}`, metadata: metadataPreferencia(mono, null, null, { pack: 4900 }) })));
  const indice = /\[(?:mp|mercadopago|paypal|stripe):[0-9A-Za-z]+\]/;
  check("pack: su marca no matchea el índice único de ventas", !indice.test(marcaPack("123")) && indice.test(marcaPago("123")));
  check("pack: su marca no contiene la de la venta", !marcaPack("123").includes(marcaPago("123")));
  const oferta = metadataPreferencia(PRODUCTOS["planilla-comercio"], null, null, { precio: 8900, oferta: "123456789" });
  check("oferta: precio rebajado en metadata", oferta.precio === "8900" && ofertaDelPago(pago(8900, { metadata: oferta })) === "123456789");
  check("oferta: aprueba por el precio rebajado", pagoAprobado(pago(8900, { metadata: oferta, external_reference: `planilla-comercio:${crypto.randomUUID()}` }), PRODUCTOS["planilla-comercio"]));
  check("oferta: vigente recién pagado", ofertaVigente(pago(19800)));
  check("oferta: una compra con oferta no abre otra", !ofertaVigente(pago(8900, { metadata: oferta, external_reference: `planilla-comercio:${crypto.randomUUID()}` })));
  check("oferta: un pago por monto ajeno no abre oferta", !ofertaVigente(pago(1000)));
  process.env.MP_WEBHOOK_SECRET ??= "secreto-de-prueba";
  check("oferta: firma válida", firmaOfertaValida("123456789", firmaOferta("123456789")));
  check("oferta: firma de otro pago no vale", !firmaOfertaValida("123456780", firmaOferta("123456789")) && !firmaOfertaValida("123456789", "x"));
  check("oferta: vencida a las 49 h", !ofertaVigente(pago(19800, { date_approved: new Date(Date.now() - 49 * 3_600_000).toISOString() })));
}

// Asiento en revenue_events contra una tabla en memoria con el filtro ilike de PostgREST.
async function asiento() {
  const filas: { id: number; project_slug: string; source: string; amount: number; note: string }[] = [];
  const fetchFalso = async (url: string, init?: RequestInit): Promise<Response> => {
    if (init?.method === "POST") {
      const f = JSON.parse(String(init.body));
      const fila = { id: filas.length + 1, ...f };
      filas.push(fila);
      return new Response(JSON.stringify([fila]), { status: 201 });
    }
    if (init?.method === "DELETE") return new Response(null, { status: 204 });
    const m = decodeURIComponent(url).match(/note=ilike\.\*(.+?)\*/);
    const marca = m ? m[1] : "";
    return new Response(JSON.stringify(filas.filter((f) => f.note.toLowerCase().includes(marca.toLowerCase())).map((f) => ({ id: f.id }))), { status: 200 });
  };
  const deps = { fetch: fetchFalso, supabaseUrl: "https://x", serviceRole: "k" };
  const v = await registrarVenta(deps, { paymentId: "555", monto: 14900, moneda: "ARS", productoTitulo: "Planilla UOCRA", productoSlug: "planilla-uocra" });
  const p1 = await registrarPack(deps, { paymentId: "555", monto: 4900, moneda: "ARS", packTitulo: "Pack UOCRA", productoSlug: "planilla-uocra" });
  const p2 = await registrarPack(deps, { paymentId: "555", monto: 4900, moneda: "ARS", packTitulo: "Pack UOCRA", productoSlug: "planilla-uocra" });
  const v2 = await registrarVenta(deps, { paymentId: "555", monto: 14900, moneda: "ARS", productoTitulo: "Planilla UOCRA", productoSlug: "planilla-uocra" });
  check("asiento: venta base nueva", !v.duplicado);
  check("asiento: pack nuevo aunque la venta base exista", !p1.duplicado);
  check("asiento: pack idempotente", p2.duplicado);
  check("asiento: la venta base no se confunde con el pack", v2.duplicado && filas.length === 2);
  const pack = filas.find((f) => f.source === "bump-checkout");
  check("asiento: pack como calcular-ar/bump-checkout por su precio", pack?.project_slug === "calcular-ar" && pack.amount === 4900, pack);
  check("asiento: venta base sigue como planilla", filas[0].project_slug === "planillas-ar" && filas[0].amount === 14900);
  const o = await registrarVenta(deps, { paymentId: "777", monto: 8900, moneda: "ARS", productoTitulo: "Planilla Comercio", productoSlug: "planilla-comercio", origen: { projectSlug: "calcular-ar", source: "bump-checkout", detalle: "oferta post-compra del pago 555" } });
  check("asiento: oferta post-compra como bump-checkout", !o.duplicado && filas.at(-1)?.source === "bump-checkout" && filas.at(-1)?.amount === 8900);
  const d = await registrarDevolucionPack(deps, { paymentId: "555", monto: 4900, moneda: "ARS", motivo: "reembolso" });
  check("asiento: devolución del pack negativa", !d.duplicado && filas.at(-1)?.amount === -4900);
}

async function main() {
  letrasUnidad();
  cobro();
  await asiento();
  catalogo();
  const dir = path.join(process.cwd(), "private");
  for (const conv of CONVENIOS_PACK) {
    const ruta = path.join(dir, ARCHIVO_PACK[conv]);
    if (!existsSync(ruta)) await generarPack(conv);
    const libro = await abrirLibro(ruta);
    for (const h of Object.values(HOJAS_PACK)) check(`${conv}: hoja ${h}`, libro.hojas.includes(h), libro.hojas);
    if (conv === "comercio") recibosComercio(libro);
    if (conv === "uocra") recibosUocra(libro);
    if (conv === "camioneros") recibosCamioneros(libro);
    if (conv === "casas") recibosCasas(libro);
    aguinaldo(libro, conv);
    if (conv === "comercio" || conv === "camioneros") liquidacionLct(libro, conv);
    if (conv === "casas") liquidacionCasas(libro);
    if (conv === "uocra") liquidacionUocra(libro);
  }
  console.log(`${oks} OK · ${fallas} FAIL`);
  if (fallas) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
