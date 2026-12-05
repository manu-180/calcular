// Verificación del modo «fallecimiento» del Informe de liquidación final (producto pago).
// Correr con: npx tsx scripts/check_informe_fallecimiento.ts
//
// El informe se vende en /indemnizacion-por-fallecimiento a la familia del trabajador. Lo que no se
// puede romper:
//   1. Los números son los de la calculadora de esa página (lib/muerte-trabajador.ts): art. 248 =
//      la mitad del 245, SIN preaviso ni integración, más la liquidación final. Si el informe le
//      mostrara a la familia los rubros de un despido, le estaría vendiendo montos equivocados.
//   2. El reparto es el del art. 248: partes iguales entre los titulares que llama el artículo.
//   3. `validar` sigue siendo una puerta contra input hostil, y el modo despido no cambia: su JSON
//      canónico sigue teniendo las mismas cinco claves.
//   4. La página de fallecimiento deja guardado el caso con el mismo criterio con que calcula.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { calcularMuerteTrabajador } from "../src/lib/muerte-trabajador";
import { diasDelMesTrabajados } from "../src/lib/liquidacion";
import { DIVISOR_DIA } from "../src/data/indemnizacion";
import { DIAS_LIBERACION_EMPLEADOR } from "../src/data/muerte-trabajador";
import { prefill, datosDeLaCalculadoraFallecimiento } from "../src/lib/prefill/indemnizacion";
import { armarInforme } from "../src/app/(ar)/informes/indemnizacion/_modelo";
import { cifrasFallecimiento } from "../src/components/informe-indemnizacion/OfertaFallecimiento";

let fallas = 0;
function check(nombre: string, cond: boolean, detalle?: unknown) {
  if (cond) console.log(`OK   ${nombre}`);
  else {
    fallas++;
    console.error(`FAIL ${nombre}`, detalle ?? "");
  }
}
const cerca = (a: number, b: number, tol = 0.01) => Math.abs(a - b) < tol;
const v = (raw: unknown) => prefill.validar(raw);

const familia = { conyugeOConviviente: true, hijosMenores: 2, hijosMayoresConCUD: 0, hijosMayores: 1, padresACargo: 0 };
const base = {
  sueldo: 1_300_000,
  ingreso: "2018-05-10",
  despido: "2026-10-17",
  preaviso: false,
  tope: null as number | null,
  motivo: "fallecimiento",
  familia,
};

// ===========================================================================
// 1 · Mismos números que la calculadora de /indemnizacion-por-fallecimiento
// ===========================================================================
const casos: { nombre: string; d: typeof base }[] = [
  { nombre: "caso base", d: base },
  { nombre: "con tope que se aplica", d: { ...base, tope: 900_000 } },
  { nombre: "fin de mes", d: { ...base, despido: "2026-11-30" } },
  { nombre: "período de prueba", d: { ...base, ingreso: "2026-08-01", despido: "2026-10-15" } },
  { nombre: "sólo padres a cargo", d: { ...base, familia: { conyugeOConviviente: false, hijosMenores: 0, hijosMayoresConCUD: 0, hijosMayores: 0, padresACargo: 2 } } },
];

for (const { nombre, d: crudo } of casos) {
  const d = v(crudo);
  check(`${nombre}: validar lo acepta`, d !== null, crudo);
  if (!d) continue;
  check(`${nombre}: conserva el motivo`, d.motivo === "fallecimiento");
  const inf = armarInforme(d);
  check(`${nombre}: el informe se arma`, inf !== null);
  if (!inf) continue;
  const m = calcularMuerteTrabajador({
    ingresoISO: crudo.ingreso,
    fallecimientoISO: crudo.despido,
    mejorRemuneracion: crudo.sueldo,
    familia: crudo.familia,
    topeCCT: crudo.tope ?? undefined,
  })!;
  check(`${nombre}: el informe es de fallecimiento`, inf.motivo === "fallecimiento" && inf.muerte !== null);
  check(`${nombre}: sin preaviso ni integración`, !inf.rubros.some((r) => /preaviso|integracion/.test(r.clave)));
  const ant = inf.rubros.find((r) => r.clave === "antiguedad");
  if (m.enPeriodoPrueba) {
    check(`${nombre}: en período de prueba no hay rubro de antigüedad`, ant === undefined);
  } else {
    check(`${nombre}: antigüedad = art. 248 (la mitad del 245)`, !!ant && cerca(ant.monto, m.indemnizacionArt248) && cerca(ant.monto * 2, m.indemnizacionArt245), ant);
    check(`${nombre}: la norma del rubro es la del 248`, !!ant && ant.norma.includes("248"));
  }
  check(`${nombre}: total indemnización = art. 248`, cerca(inf.totalIndemnizacion, m.indemnizacionArt248));
  const dias = diasDelMesTrabajados(crudo.ingreso, crudo.despido);
  const diasMonto = (crudo.sueldo / DIVISOR_DIA) * dias;
  check(`${nombre}: días del mes con el mismo criterio que el despido`, cerca(inf.diasMes.monto, diasMonto));
  check(`${nombre}: total = total de la calculadora + días del mes`, cerca(inf.total, m.totalGeneral + diasMonto), { inf: inf.total, calc: m.totalGeneral + diasMonto });
  check(`${nombre}: totalCalculadora = lo que muestra la página`, cerca(inf.totalCalculadora, m.totalGeneral));
  for (const [clave, monto] of [
    ["sac-proporcional", m.sacProporcional.monto],
    ["vacaciones", m.vacaciones.monto],
    ["sac-vacaciones", m.vacaciones.sac],
  ] as const) {
    const r = inf.rubros.find((x) => x.clave === clave);
    check(`${nombre}: ${clave} igual a la calculadora`, !!r && cerca(r.monto, monto), { informe: r?.monto, calc: monto });
  }
  check(`${nombre}: reparto igual a la calculadora`, inf.muerte!.beneficiarios.titulares === m.beneficiarios.titulares && inf.muerte!.porBeneficiario === m.porBeneficiario);
  const lib = inf.plazos.find((p) => p.clave === "liberacion");
  check(`${nombre}: plazo de ${DIAS_LIBERACION_EMPLEADOR} días del art. 248 con fecha`, !!lib && lib.fecha !== null && lib.norma.includes("248"), lib);
  check(`${nombre}: no aparece el seguro de desempleo`, !inf.plazos.some((p) => p.clave === "desempleo"));
}

{
  const inf = armarInforme(v(base)!)!;
  check("reparto: cónyuge + 2 menores = 3 titulares (el hijo mayor sin CUD queda afuera)", inf.muerte!.beneficiarios.titulares === 3);
  const lib = inf.plazos.find((p) => p.clave === "liberacion")!;
  check("30 días corridos desde el fallecimiento: 17/10 → 16/11", lib.fecha === "2026-11-16", lib.fecha);
}

// ===========================================================================
// 2 · validar: puerta contra input hostil, y el despido intacto
// ===========================================================================
{
  const despido = { sueldo: 1_000_000, ingreso: "2020-01-01", despido: "2026-09-14", preaviso: false, tope: null };
  const r = v(despido);
  check("despido: el JSON canónico sigue con sus cinco claves", r !== null && Object.keys(r).sort().join() === "despido,ingreso,preaviso,sueldo,tope", r && Object.keys(r));
  check("despido: motivo «despido» explícito también da las cinco claves", Object.keys(v({ ...despido, motivo: "despido" }) ?? {}).sort().join() === "despido,ingreso,preaviso,sueldo,tope");
  const inf = armarInforme(r!)!;
  check("despido: el informe sigue siendo de despido", inf.motivo === "despido" && inf.muerte === null && inf.rubros.some((x) => x.clave === "preaviso"));

  const f = v(base)!;
  check("fallecimiento: el preaviso no viaja (siempre false)", v({ ...base, preaviso: true })?.preaviso === false);
  check("fallecimiento: sólo las claves esperadas", Object.keys(f).sort().join() === "despido,familia,ingreso,motivo,preaviso,sueldo,tope", Object.keys(f));
  check("fallecimiento: familia sólo con sus cinco números", Object.keys(f.familia!).sort().join() === "conyugeOConviviente,hijosMayores,hijosMayoresConCUD,hijosMenores,padresACargo");
  check("fallecimiento sin familia: pasa, con todo en cero", v({ ...base, familia: undefined })?.familia?.hijosMenores === 0);
  check("el JSON canónico entra holgado en la metadata (2048)", JSON.stringify(f).length < 400, JSON.stringify(f).length);

  const hostiles: [string, unknown][] = [
    ["motivo desconocido", { ...base, motivo: "renuncia" }],
    ["motivo numérico", { ...base, motivo: 1 }],
    ["familia como string", { ...base, familia: "x" }],
    ["familia como array", { ...base, familia: [1, 2] }],
    ["hijos negativos", { ...base, familia: { ...familia, hijosMenores: -1 } }],
    ["hijos con decimales", { ...base, familia: { ...familia, hijosMenores: 1.5 } }],
    ["hijos absurdos", { ...base, familia: { ...familia, hijosMenores: 500 } }],
    ["padres de más", { ...base, familia: { ...familia, padresACargo: 3 } }],
    ["cónyuge como string", { ...base, familia: { ...familia, conyugeOConviviente: "si" } }],
    ["fechas invertidas", { ...base, despido: "2017-01-01" }],
  ];
  for (const [nombre, raw] of hostiles) check(`hostil: ${nombre} → null`, v(raw) === null, v(raw));

  const sucio = v({ ...base, familia: { ...familia, nombre: "<script>", dni: "30123456" }, nombre: "ACME" });
  check("campos de más dentro de familia no se cuelan", sucio !== null && !/script|ACME|30123456/.test(JSON.stringify(sucio)));
}

// ===========================================================================
// 3 · La página de fallecimiento guarda el caso con el mismo criterio con que calcula
// ===========================================================================
{
  const d = datosDeLaCalculadoraFallecimiento({
    sueldo: 1_300_000,
    ingresoISO: "2018-05-10",
    fallecimientoISO: "2026-10-17",
    conoceTope: false,
    topeInput: "",
    familia,
  });
  check("datosDeLaCalculadoraFallecimiento: pasa validar", v(d) !== null, d);
  check("datosDeLaCalculadoraFallecimiento: tope sin tildar = null", d.tope === null);

  const fuente = readFileSync(join(__dirname, "..", "src", "components", "CalculadoraMuerteTrabajador.tsx"), "utf8");
  for (const linea of [
    "datosDeLaCalculadoraFallecimiento({",
    "recordarDatosCompra(SLUG_INFORME, datosCompra)",
    "topeCCT: conoceTope && tope > 0 ? tope : undefined,",
    "<OfertaInformeFallecimiento",
  ]) {
    check(`la calculadora de fallecimiento contiene «${linea}»`, fuente.includes(linea));
  }
}

// ===========================================================================
// 4 · La oferta se pinta SIEMPRE, no sólo con resultado
// ===========================================================================
// POR QUÉ (5/12/2026): la página se usaba 52 veces por mes y el panel la daba por «no vende nada»
// con el producto ya construido. La oferta colgaba de `resultado && datosCompra`, o sea que sólo
// aparecía si la persona cargaba sueldo y las dos fechas. Dos consecuencias, ninguna visible como
// error: quien no completa el formulario (la mayoría de las visitas) no se enteraba de que había
// algo a la venta, y el marcador `data-oferta` no llegaba al HTML del servidor, que es lo único que
// mira el observador de ofertas de rastreo.ts (barre `[data-oferta]` al cargar y a los 2,5 s, y no
// vuelve) y el smoke de post-deploy. Sin esa medición `interesCompra` queda clavado en 0 y la regla
// de lecturas.ts vuelve a dar la página por muda. Es el molde de /despido-de-delegado-gremial.
{
  const oferta = readFileSync(join(__dirname, "..", "src", "components", "informe-indemnizacion", "OfertaFallecimiento.tsx"), "utf8");
  const calc = readFileSync(join(__dirname, "..", "src", "components", "CalculadoraMuerteTrabajador.tsx"), "utf8");

  check("la oferta acepta un resultado nulo", oferta.includes("res: ResultadoMuerte | null"));
  check("la oferta lleva el marcador data-oferta", oferta.includes("data-oferta={SLUG_INFORME}"));
  check(
    "la calculadora no condiciona la oferta a tener resultado",
    !calc.includes("{resultado && datosCompra && <OfertaInformeFallecimiento") &&
      calc.includes("<OfertaInformeFallecimiento res={resultado}"),
  );
  check(
    "el smoke de post-deploy vigila la oferta en producción",
    readFileSync(join(__dirname, "datos-vivos", "smoke.ts"), "utf8").includes(
      '{ ruta: "/indemnizacion-por-fallecimiento", debeContener:',
    ),
  );
  check(
    "el precio sale del catálogo, no escrito a mano en la página",
    readFileSync(join(__dirname, "..", "src", "app", "(ar)", "indemnizacion-por-fallecimiento", "page.tsx"), "utf8").includes(
      'productoPorSlug("informe-indemnizacion")?.precio',
    ),
  );

  // Las cifras que la oferta llega a nombrar, en los dos bordes. Sin resultado no se afirma nada;
  // sin beneficiarios cargados hay total y NO hay reparto (dividir por cero o inventar un titular
  // serían las dos formas de mentir); en período de prueba no hay art. 248 pero sí liquidación
  // final, así que el total sigue siendo un monto real.
  check("sin resultado la oferta no afirma ninguna cifra", cifrasFallecimiento(null) === null);

  const res = (f: typeof familia, extra?: { ingreso?: string; despido?: string }) =>
    calcularMuerteTrabajador({
      ingresoISO: extra?.ingreso ?? "2018-05-10",
      fallecimientoISO: extra?.despido ?? "2026-10-17",
      mejorRemuneracion: 1_300_000,
      familia: f,
    })!;

  const conFamilia = res(familia);
  const c = cifrasFallecimiento(conFamilia);
  check("con beneficiarios se afirman total y reparto", c !== null && c.total > 0 && c.porBeneficiario !== null, c);
  check(
    "el total es el del motor y el reparto es el del art. 248",
    c !== null && c.total === conFamilia.totalGeneral && c.porBeneficiario === conFamilia.porBeneficiario,
  );
  // El reparto es una parte de la indemnización del art. 248, NO del total: la liquidación final no
  // se divide con la regla del 248. Importa para el texto, que tiene que atribuirlo a esa
  // indemnización; si no, poner las dos cifras juntas invita a dividir el total por los titulares y
  // eso da otro número (acá: 2.759.605 en vez de 2.250.000).
  check(
    "el reparto por titular sale del art. 248 y no del total general",
    c !== null &&
      c.porBeneficiario !== null &&
      cerca(c.porBeneficiario * conFamilia.beneficiarios.titulares, conFamilia.indemnizacionArt248) &&
      !cerca(c.porBeneficiario * conFamilia.beneficiarios.titulares, conFamilia.totalGeneral),
    { porTitular: c?.porBeneficiario, titulares: conFamilia.beneficiarios.titulares, art248: conFamilia.indemnizacionArt248, total: conFamilia.totalGeneral },
  );
  check(
    "la oferta atribuye el reparto a la indemnización del art. 248, no al total",
    oferta.includes("de esa indemnización") && oferta.includes("cada titular cobra"),
  );

  const SIN_NADIE = { conyugeOConviviente: false, hijosMenores: 0, hijosMayoresConCUD: 0, hijosMayores: 0, padresACargo: 0 };
  const sinNadie = res(SIN_NADIE);
  const cSin = cifrasFallecimiento(sinNadie);
  check(
    "sin beneficiarios cargados hay total pero no se afirma ningún reparto",
    sinNadie.porBeneficiario === null && cSin !== null && cSin.total > 0 && cSin.porBeneficiario === null,
    { porBeneficiario: sinNadie.porBeneficiario, cifras: cSin },
  );

  const enPrueba = res(familia, { ingreso: "2026-08-01", despido: "2026-10-15" });
  const cPrueba = cifrasFallecimiento(enPrueba);
  check(
    "en período de prueba no hay art. 248 pero el total de la liquidación final sigue siendo real",
    enPrueba.indemnizacionArt248 === 0 && enPrueba.totalGeneral > 0 && cPrueba !== null && cPrueba.total > 0,
    { art248: enPrueba.indemnizacionArt248, total: enPrueba.totalGeneral },
  );
  check(
    "en período de prueba, sin indemnización que repartir, no se afirma un reparto",
    cPrueba !== null && cPrueba.porBeneficiario === null,
    { porBeneficiario: enPrueba.porBeneficiario },
  );
}

if (fallas) {
  console.error(`\n${fallas} chequeo(s) fallaron`);
  process.exit(1);
}
console.log("\nTodo OK: el informe de fallecimiento calcula lo mismo que la página y validar no deja pasar basura.");
