// Verificación de la lógica del monotributo (categoría, cuota, recategorización y aumento).
// Correr con: npx tsx scripts/check_monotributo.ts
//
// Chequea: (1) la INTEGRIDAD INTERNA de la tabla oficial de ARCA (cada total = impuesto
// integrado + SIPA + obra social, y los topes de facturación son estrictamente crecientes),
// (2) categoriaParaFacturacion en sus bordes (0, tope exacto de cada categoría, por encima del
// tope máximo), (3) cuotaMensual (servicios vs venta, y el descuento de SIPA+OS para quien ya
// aporta en relación de dependencia), (4) calcular (excedido, margen, porcentaje sobre
// facturación), (5) compararTramite (con los topes de la tabla nueva, que son los que usa ARCA),
// (6) la ventana derivada de la fecha, (7) la cuenta del aumento contra lo que publicó ARCA y
// (8) el cargador de la tabla (scripts/gen_monotributo.ts): qué publica solo y qué no.

import { readFileSync } from "node:fs";
import path from "node:path";
import {
  CATEGORIAS,
  TOPE_MAXIMO,
  siguienteActualizacion,
  ventanaRecategorizacion,
  type Categoria,
  type EscalaMonotributo,
} from "../src/data/monotributo";
import { ESCALA_ANTERIOR, ESCALA_PROXIMA, ESCALA_VIGENTE } from "../src/data/monotributo-escala";
import { categoriaParaFacturacion, cuotaMensual, calcular } from "../src/lib/monotributo";
import { aumentoDeLaPagina, datosDelTramite, semestreDe } from "../src/lib/monotributo-aumento";
import { compararTramite, moverEscala, type DatosDelTramite } from "../src/lib/monotributo-tramite";
import { IMPORTES, decidir, leerTablas, problemasDe, renderizar, type Escalas } from "./gen_monotributo";

let fallas = 0;

function check(nombre: string, cond: boolean, detalle?: unknown) {
  if (cond) {
    console.log(`OK   ${nombre}`);
  } else {
    fallas++;
    console.error(`FAIL ${nombre}`, detalle ?? "");
  }
}

function aprox(a: number, b: number, tol = 0.005) {
  return Math.abs(a - b) < tol;
}

// ===========================================================================
// INTEGRIDAD DE LA TABLA OFICIAL (transcripción ARCA)
// ===========================================================================

for (const c of CATEGORIAS) {
  // Cada total publicado debe ser exactamente la suma de sus componentes.
  check(
    `cat ${c.cat}: totalServicios = impuesto + SIPA + OS`,
    aprox(c.totalServicios, c.impuestoServicios + c.sipa + c.obraSocial),
    { totalServicios: c.totalServicios, suma: c.impuestoServicios + c.sipa + c.obraSocial },
  );
  check(
    `cat ${c.cat}: totalVenta = impuesto + SIPA + OS`,
    aprox(c.totalVenta, c.impuestoVenta + c.sipa + c.obraSocial),
    { totalVenta: c.totalVenta, suma: c.impuestoVenta + c.sipa + c.obraSocial },
  );
}

// Los topes de facturación deben ser estrictamente crecientes (de A a K) para que
// `find` (primera categoría cuyo tope alcanza) devuelva la correcta.
for (let i = 1; i < CATEGORIAS.length; i++) {
  check(
    `topes crecientes: ${CATEGORIAS[i - 1].cat} < ${CATEGORIAS[i].cat}`,
    CATEGORIAS[i].ingresosBrutosMax > CATEGORIAS[i - 1].ingresosBrutosMax,
  );
}

check("TOPE_MAXIMO = tope de la última categoría", TOPE_MAXIMO === CATEGORIAS[CATEGORIAS.length - 1].ingresosBrutosMax);

// ===========================================================================
// categoriaParaFacturacion — bordes
// ===========================================================================

check("facturación 0 → categoría A", categoriaParaFacturacion(0)?.cat === "A");
check(
  "facturación = tope exacto de A → categoría A",
  categoriaParaFacturacion(CATEGORIAS[0].ingresosBrutosMax)?.cat === "A",
);
check(
  "facturación = tope de A + 1 centavo → categoría B",
  categoriaParaFacturacion(CATEGORIAS[0].ingresosBrutosMax + 0.01)?.cat === "B",
);
check(
  "facturación = TOPE_MAXIMO exacto → categoría K",
  categoriaParaFacturacion(TOPE_MAXIMO)?.cat === "K",
);
check(
  "facturación > TOPE_MAXIMO → null (excede monotributo)",
  categoriaParaFacturacion(TOPE_MAXIMO + 1) === null,
);

// ===========================================================================
// cuotaMensual — servicios vs venta y relación de dependencia
// ===========================================================================

{
  const catC = CATEGORIAS.find((c) => c.cat === "C")!;
  const servicios = cuotaMensual(catC, "servicios", false);
  const venta = cuotaMensual(catC, "venta", false);
  check("cuota C servicios usa impuestoServicios", servicios.impuestoIntegrado === catC.impuestoServicios);
  check("cuota C venta usa impuestoVenta", venta.impuestoIntegrado === catC.impuestoVenta);
  check("cuota C servicios: total = suma de componentes", aprox(servicios.total, servicios.impuestoIntegrado + servicios.sipa + servicios.obraSocial));
  check("cuota C servicios coincide con totalServicios de la tabla", aprox(servicios.total, catC.totalServicios));
  check("cuota C venta coincide con totalVenta de la tabla", aprox(venta.total, catC.totalVenta));
}

{
  // Quien trabaja en relación de dependencia ya aporta jubilación y OS por su empleo:
  // solo paga el impuesto integrado (SIPA y OS quedan en 0).
  const catH = CATEGORIAS.find((c) => c.cat === "H")!;
  const conEmpleo = cuotaMensual(catH, "servicios", true);
  check("cuota H con relación de dependencia: SIPA = 0", conEmpleo.sipa === 0);
  check("cuota H con relación de dependencia: OS = 0", conEmpleo.obraSocial === 0);
  check(
    "cuota H con relación de dependencia: total = solo impuesto integrado",
    aprox(conEmpleo.total, catH.impuestoServicios),
  );
}

// ===========================================================================
// calcular — excedido, margen y porcentaje
// ===========================================================================

{
  const r = calcular(TOPE_MAXIMO + 1, "servicios", false);
  check("calcular por encima del tope → excedido", r.tipo === "excedido" && r.tope === TOPE_MAXIMO);
}

{
  const facturacion = 5_000_000; // cae en categoría A
  const r = calcular(facturacion, "servicios", false);
  check("calcular $5M → tipo ok", r.tipo === "ok");
  if (r.tipo === "ok") {
    check("calcular $5M → categoría A", r.categoria.cat === "A");
    check(
      "calcular: margenHastaTope = tope − facturación",
      aprox(r.margenHastaTope, r.categoria.ingresosBrutosMax - facturacion),
    );
    check(
      "calcular: porcentaje = cuota / (facturación/12) × 100",
      aprox(r.porcentajeSobreFacturacion!, (r.cuota.total / (facturacion / 12)) * 100, 0.01),
    );
  }
}

{
  // Facturación 0 → porcentaje sobre facturación es null (no dividir por cero).
  const r = calcular(0, "servicios", false);
  check("calcular $0 → porcentaje null", r.tipo === "ok" && r.porcentajeSobreFacturacion === null);
}

// ===========================================================================
// (5) compararTramite: la recategorización con los topes que usa ARCA
// ===========================================================================

const CON_LA_VIGENTE: DatosDelTramite = {
  estado: "vigente",
  mes: "agosto",
  mesDePublicacion: "julio",
  textoCierre: "hasta el 5 de agosto",
  dozeMeses: "julio y junio",
  periodoCerrado: true,
  piso: 1,
  coeficiente: 1,
  techo: 1,
  faltan: [],
};
const SUBE_11: DatosDelTramite = { ...CON_LA_VIGENTE, estado: "estimado", piso: 1.09, coeficiente: 1.11, techo: 1.12, faltan: ["diciembre"] };
const TOPE_A = CATEGORIAS[0].ingresosBrutosMax;

function comparar(cat: string, facturacion: number, d: DatosDelTramite, proxima: EscalaMonotributo | null = null) {
  const r = compararTramite(cat, facturacion, "servicios", false, d, proxima);
  if (r?.tipo !== "ok") throw new Error(`esperaba una categoría para ${cat} con ${facturacion}`);
  return r;
}

check("recat con categoría inexistente → null", compararTramite("Z", 5_000_000, "servicios", false, CON_LA_VIGENTE, null) === null);
check(
  "recat por encima del máximo de hoy → excedido, aunque la tabla nueva lo cubra",
  compararTramite("K", TOPE_MAXIMO + 1, "servicios", false, SUBE_11, null)?.tipo === "excedido",
);

{
  const sube = comparar("A", CATEGORIAS[4].ingresosBrutosMax, CON_LA_VIGENTE);
  check("recat A→E: sube y la cuota es más cara", sube.movimiento === "sube" && sube.nueva.cat === "E" && sube.diferencia > 0);

  const baja = comparar("E", 1_000_000, CON_LA_VIGENTE);
  check("recat E→A: baja y la cuota es más barata", baja.movimiento === "baja" && baja.nueva.cat === "A" && baja.diferencia < 0);
  check("recat E→A: el ahorro se mide contra quedarse en la E", baja.cuotaSiNoCambia.total === baja.cuotaHoy.total);

  const igual = comparar("A", 5_000_000, CON_LA_VIGENTE);
  check("recat A→A con la misma tabla: igual y diferencia 0", igual.movimiento === "igual" && aprox(igual.diferencia, 0));
}

{
  // Lo que la página contaba mal hasta el 24/12/2026: comparaba con el tope de hoy y mandaba a subir a
  // quien con la tabla nueva se queda donde está.
  const r = comparar("A", TOPE_A * 1.05, SUBE_11);
  check("5 % arriba del tope de hoy con una suba de 11 %: sigue en la A", r.movimiento === "igual" && r.conTopesDeHoy === "B" && r.otraPosible === null);
  check("el tope que se informa es el nuevo", aprox(r.topeDeLaMisma, TOPE_A * 1.11, 0.01), r.topeDeLaMisma);
  check("y la cuota es la de la tabla nueva", aprox(r.cuotaNueva.total, r.cuotaHoy.total * 1.11, 0.03), r.cuotaNueva.total);

  const alLimite = comparar("A", TOPE_A * 1.1, SUBE_11);
  check("entre el piso y la estimación: avisa que le puede tocar la B", alLimite.nueva.cat === "A" && alLimite.otraPosible === "B");

  const proxima = { desde: "2027-02-01", consultadoEl: "2027-01-15", categorias: moverEscala(CATEGORIAS, 1.1143) };
  const publicada = comparar("A", TOPE_A * 1.1, { ...SUBE_11, estado: "oficial" }, proxima);
  check("con la tabla publicada manda la tabla, no la estimación", publicada.nueva.cat === "A" && publicada.otraPosible === null && publicada.topeDeLaMisma === proxima.categorias[0].ingresosBrutosMax);
}

// ===========================================================================
// (6) VENTANA DE RECATEGORIZACIÓN DERIVADA
// Regla oficial de ARCA (recategorizacion.asp): dos veces por año, febrero y agosto, el
// trámite hasta el día 5 inclusive; la de agosto rige devengado agosto→enero y la de
// febrero, febrero→julio. Como el texto ya no se escribe a mano, lo que hay que anclar es
// la DERIVACIÓN: estas fechas fijas son la prueba de que el 6 de agosto la página cambia sola.

function enAR(iso: string): Date {
  // Mediodía de Argentina, para que el desplazamiento a UTC no corra el día.
  return new Date(`${iso}T15:00:00Z`);
}

{
  const TABLA_DE_AGOSTO = { desde: "2026-08-01", consultadoEl: "2026-07-29" };
  const casos: Array<{
    hoy: string;
    cierre: string;
    abierta: boolean;
    dias: number;
    rigeDesde: string;
  }> = [
    { hoy: "2026-08-01", cierre: "2026-08-05", abierta: true, dias: 4, rigeDesde: "agosto de 2026" },
    { hoy: "2026-08-05", cierre: "2026-08-05", abierta: true, dias: 0, rigeDesde: "agosto de 2026" },
    // El día 6 pasa sola a la ventana de febrero del año siguiente.
    { hoy: "2026-08-06", cierre: "2027-02-05", abierta: false, dias: 183, rigeDesde: "febrero de 2027" },
    { hoy: "2026-12-31", cierre: "2027-02-05", abierta: false, dias: 36, rigeDesde: "febrero de 2027" },
    // Enero apunta a la ventana de febrero del MISMO año (no a la del siguiente).
    { hoy: "2027-01-10", cierre: "2027-02-05", abierta: false, dias: 26, rigeDesde: "febrero de 2027" },
    { hoy: "2027-02-05", cierre: "2027-02-05", abierta: true, dias: 0, rigeDesde: "febrero de 2027" },
    // Y el 6 de febrero apunta a agosto del mismo año.
    { hoy: "2027-02-06", cierre: "2027-08-05", abierta: false, dias: 180, rigeDesde: "agosto de 2027" },
  ];

  for (const c of casos) {
    const v = ventanaRecategorizacion(enAR(c.hoy), TABLA_DE_AGOSTO);
    check(`ventana ${c.hoy} → cierre ${c.cierre}`, v.cierreISO === c.cierre, v.cierreISO);
    check(`ventana ${c.hoy} → abierta=${c.abierta}`, v.abierta === c.abierta, v.abierta);
    check(`ventana ${c.hoy} → faltan ${c.dias} días`, v.diasParaElCierre === c.dias, v.diasParaElCierre);
    check(`ventana ${c.hoy} → rige desde ${c.rigeDesde}`, v.rigeDesde === c.rigeDesde, v.rigeDesde);
  }

  // Novedad 5497 de ARCA (15/1/2026): el trámite abre el día que publica la tabla nueva.
  const publicada = { desde: "2027-02-01", consultadoEl: "2027-01-15" };
  for (const [hoy, abierta] of [["2027-01-14", false], ["2027-01-15", true], ["2027-01-31", true], ["2027-02-05", true], ["2027-02-06", false]] as const) {
    check(`ventana ${hoy} con la tabla publicada el 15/1 → abierta=${abierta}`, ventanaRecategorizacion(enAR(hoy), publicada).abierta === abierta);
  }

  const ago = ventanaRecategorizacion(enAR("2026-08-05"), TABLA_DE_AGOSTO);
  check("ventana agosto: texto de cierre", ago.textoCierre === "hasta el 5 de agosto de 2026", ago.textoCierre);
  check("ventana agosto: rige hasta enero del año siguiente", ago.rigeHasta === "enero de 2027", ago.rigeHasta);
  // Ley 24.977, Anexo, art. 9: los doce meses cierran con el semestre calendario.
  check("ventana agosto: 12 meses evaluados", ago.dozeMeses === "julio de 2025 y junio de 2026", ago.dozeMeses);

  const feb = ventanaRecategorizacion(enAR("2027-02-01"), TABLA_DE_AGOSTO);
  check("ventana febrero: texto de cierre", feb.textoCierre === "hasta el 5 de febrero de 2027", feb.textoCierre);
  check("ventana febrero: rige hasta julio del mismo año", feb.rigeHasta === "julio de 2027", feb.rigeHasta);
  check("ventana febrero: 12 meses evaluados", feb.dozeMeses === "enero y diciembre de 2026", feb.dozeMeses);

  // Anti-drift: la ventana derivada de HOY nunca puede estar vencida.
  const hoyV = ventanaRecategorizacion();
  check("ventana de hoy no está vencida", new Date(`${hoyV.cierreISO}T23:59:00-03:00`).getTime() >= Date.now(), hoyV);
  check("ventana de hoy: mes válido (2 u 8)", hoyV.mes === 2 || hoyV.mes === 8, hoyV.mes);
}

// ===========================================================================
// (7) LA CUENTA DEL AUMENTO contra lo que publicó ARCA
// ===========================================================================

const SIGUIENTE = siguienteActualizacion(ESCALA_VIGENTE.desde);

{
  const s = semestreDe(ESCALA_VIGENTE.desde);
  const problemas = problemasDe(CATEGORIAS, ESCALA_ANTERIOR.categorias, s);
  check("la tabla vigente es la anterior movida por un solo coeficiente, el del IPC", problemas.length === 0, problemas.slice(0, 5));
  if (s.publicados === 6) {
    const columnas = [...IMPORTES, "totalServicios", "totalVenta"] as const;
    const lejos = moverEscala(ESCALA_ANTERIOR.categorias, s.coeficiente).flatMap((c, i) =>
      columnas.filter((k) => Math.abs(c[k] - CATEGORIAS[i][k]) > 0.025).map((k) => `${c.cat} ${k}: ${c[k]} y ARCA ${CATEGORIAS[i][k]}`),
    );
    check("nuestra cuenta da lo que publicó ARCA en los 99 importes (hasta 2 centavos)", lejos.length === 0, lejos.slice(0, 5));
  }

  const p = semestreDe(SIGUIENTE);
  check("la estimación queda entre el piso y el techo", p.piso <= p.coeficiente && p.coeficiente <= p.techo, p);
  check("el semestre tiene seis meses y cuenta bien los publicados", p.meses.length === 6 && p.meses.filter((m) => m.variacion !== null).length === p.publicados, p);

  const a = aumentoDeLaPagina();
  check(
    "la página del aumento trae las 11 categorías con cuota y tope más altos",
    a.despues.length === 11 && a.despues.every((c, i) => c.totalServicios > a.antes[i].totalServicios && c.ingresosBrutosMax > a.antes[i].ingresosBrutosMax),
  );

  const t = datosDelTramite();
  check("la calculadora pide los mismos doce meses que anuncia la página", t.dozeMeses === ventanaRecategorizacion().dozeMeses, t.dozeMeses);
  check("los primeros días del mes en que cambia la tabla se usa la vigente", datosDelTramite(enAR(`${ESCALA_VIGENTE.desde.slice(0, 8)}03`)).estado === "vigente");
  check("antes de que cambie, no", datosDelTramite(enAR(`${SIGUIENTE.slice(0, 8)}03`)).estado !== "vigente");
}

// ===========================================================================
// (8) EL CARGADOR: qué publica solo y qué deja para una persona
// ===========================================================================

const enPesos = (n: number) => `$${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Con las tres trampas de la página real: un comentario con una fecha vieja, el atributo summary con otra
 *  y una columna comentada en el medio de cada fila. */
function htmlDeArca(desde: string, categorias: readonly Categoria[]): string {
  const [anio, mes, dia] = desde.split("-");
  const filas = categorias.map((c) => {
    const importes = [c.alquileresMax, c.precioUnitarioMax, c.impuestoServicios, c.impuestoVenta, c.sipa, c.obraSocial, c.totalServicios, c.totalVenta];
    return `<tr><th scope="row">${c.cat}</th><td>${enPesos(c.ingresosBrutosMax)} </td><!--<td>No excluida</td>--><td>Hasta ${c.superficieM2} m&#178;</td><td>Hasta ${c.energiaKw} kWh</td>${importes.map((n) => `<td>${enPesos(n)}&nbsp;</td>`).join("")}</tr>`;
  });
  return `<!-- VALORES VIGENTES DESDE EL 01/07/2022 --><h3>Valores de aplicación desde el ${Number(dia)}/${mes}/${anio}</h3>
<table summary="Categorías, vigente desde el 01/08/2024"><tr><th>Categoría</th><th>Ingresos brutos</th></tr>${filas.join("\n")}</table>`;
}

const diasAntes = (iso: string, dias: number) => new Date(Date.parse(`${iso}T12:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10);

{
  const actual: Escalas = { anterior: ESCALA_ANTERIOR, vigente: ESCALA_VIGENTE, proxima: null };
  const suba = 1.1143;
  const conIpcCompleto = () => ({ ...semestreDe(SIGUIENTE), publicados: 6, piso: suba, coeficiente: suba, techo: suba });
  const publicada = (desde: string, categorias: readonly Categoria[]) => leerTablas(htmlDeArca(desde, categorias));

  const [leida] = publicada(ESCALA_VIGENTE.desde, CATEGORIAS);
  check(
    "lee la tabla de ARCA sin confundirse con las fechas viejas del HTML",
    leida.desde === ESCALA_VIGENTE.desde && JSON.stringify(leida.categorias) === JSON.stringify(CATEGORIAS),
    leida,
  );
  check("la misma tabla el mismo día: nada que escribir", decidir([leida], ESCALA_VIGENTE.consultadoEl, actual).tipo === "al-dia");
  const otroDia = decidir([leida], diasAntes(SIGUIENTE, 1), actual);
  check(
    "la misma tabla otro día: sólo cambia la fecha de consulta",
    otroDia.tipo === "verificada" &&
      otroDia.escalas.vigente.consultadoEl === diasAntes(SIGUIENTE, 1) &&
      otroDia.escalas.vigente.categorias === ESCALA_VIGENTE.categorias &&
      otroDia.escalas.anterior === ESCALA_ANTERIOR,
    otroDia,
  );

  const nueva = moverEscala(CATEGORIAS, suba);
  const dia = diasAntes(SIGUIENTE, 17);
  const d = decidir(publicada(SIGUIENTE, nueva), dia, actual, conIpcCompleto);
  check(
    "la tabla nueva queda como próxima y la vigente no se toca",
    d.tipo === "escribir" && d.escalas.proxima?.desde === SIGUIENTE && d.escalas.proxima.consultadoEl === dia && d.escalas.vigente === ESCALA_VIGENTE,
    d,
  );
  if (d.tipo === "escribir") {
    check("al otro día no la vuelve a anunciar", decidir(publicada(SIGUIENTE, nueva), diasAntes(SIGUIENTE, 16), d.escalas, conIpcCompleto).tipo === "verificada");
    check("dos días antes de regir sigue como próxima", decidir([], diasAntes(SIGUIENTE, 2), d.escalas).tipo === "al-dia");
    const v = decidir([], diasAntes(SIGUIENTE, 1), d.escalas);
    check(
      "la víspera pasa a vigente, aunque ARCA no conteste",
      v.tipo === "escribir" && v.escalas.vigente.desde === SIGUIENTE && v.escalas.anterior === ESCALA_VIGENTE && v.escalas.proxima === null,
      v,
    );
  }

  const conError = (cambio: (t: Categoria[]) => void) => {
    const t = nueva.map((c) => ({ ...c }));
    cambio(t);
    return decidir(publicada(SIGUIENTE, t), dia, actual, conIpcCompleto).tipo;
  };
  check("un importe mal escrito no se publica", conError((t) => { t[3].sipa += 1000; }) === "revisar");
  check("un total que no suma no se publica", conError((t) => { t[5].totalVenta += 1; }) === "revisar");
  check("una categoría de menos no se publica", conError((t) => { t.pop(); }) === "revisar");
  check("un aumento que no es el del IPC no se publica", decidir(publicada(SIGUIENTE, moverEscala(CATEGORIAS, 1.2)), dia, actual, conIpcCompleto).tipo === "revisar");
  check("una fecha que no es 1/2 ni 1/8 no se publica", decidir(publicada("2027-03-01", nueva), dia, actual, conIpcCompleto).tipo === "revisar");
  check("un cambio en la tabla que ya rige no se publica solo", decidir(publicada(ESCALA_VIGENTE.desde, nueva), dia, actual).tipo === "revisar");
}

{
  const archivo = readFileSync(path.join(process.cwd(), "src/data/monotributo-escala.ts"), "utf8").replace(/\r\n/g, "\n");
  const esperado = renderizar({ anterior: ESCALA_ANTERIOR, vigente: ESCALA_VIGENTE, proxima: ESCALA_PROXIMA });
  check("monotributo-escala.ts es exactamente lo que escribe el cargador", archivo === esperado);
}

// ===========================================================================

console.log("");
if (fallas > 0) {
  console.error(`\n${fallas} CHECK(S) FALLARON`);
  process.exit(1);
} else {
  console.log("Todos los checks de monotributo OK");
}
