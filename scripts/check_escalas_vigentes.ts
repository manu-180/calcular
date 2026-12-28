// La escala que se publica es la del ÚLTIMO acuerdo, no la de uno reemplazado.
// Correr con: npx tsx scripts/check_escalas_vigentes.ts
//
// Por qué existe: el 27/10/2026 Comercio firmó un acuerdo que reemplazó la escala desde octubre. La
// cargada llegaba hasta diciembre, así que el semáforo de vencimientos la dio por buena y el sitio, la
// planilla y la API publicaron básicos viejos ocho semanas. Lo mismo había pasado en julio (Comercio) y
// en julio-agosto (Camioneros). Mirar el calendario no alcanza: cada tramo se recalcula acá desde el
// acuerdo que lo fija, y ningún acuerdo puede tener meses cargados con la escala del anterior.

import {
  CATEGORIAS_COMERCIO,
  COMERCIO_ACUERDOS,
  COMERCIO_INCORPORACION,
  MESES_COMERCIO,
  acuerdoComercioDe,
} from "../src/data/convenios/comercio";
import { CATEGORIAS_UOCRA, MESES_UOCRA, ZONAS_UOCRA } from "../src/data/convenios/uocra";
import { CATEGORIAS_UOCRA_577, MESES_UOCRA_577, RAMAS_UOCRA_577 } from "../src/data/convenios/uocra-577";

let fallas = 0;
function check(nombre: string, cond: boolean, detalle?: unknown) {
  if (cond) console.log(`OK   ${nombre}`);
  else {
    fallas++;
    console.error(`FAIL ${nombre}`, detalle ?? "");
  }
}

const mesC = (id: string) => MESES_COMERCIO.find((m) => m.id === id);
const orden = (m: { anio: number; mes: number }) => m.anio * 12 + m.mes;

// ── Comercio ────────────────────────────────────────────────────────────────
// Cada tramo es un % NO acumulativo sobre el total (básico + no remunerativo) del mes base del acuerdo.
// ±$2: la circular de octubre publica Vendedor A de noviembre $2 abajo de Cajeros A y Auxiliar A.
for (const a of COMERCIO_ACUERDOS) {
  const base = mesC(a.mesBase);
  check(`comercio ${a.circular}: existe el mes base ${a.mesBase}`, !!base);
  if (!base) continue;
  for (const t of a.tramos) {
    const mes = mesC(t.mesId);
    const malos = !mes
      ? ["falta el mes"]
      : CATEGORIAS_COMERCIO.filter((c) => {
          const esperado = (base.basicos[c.id] + base.noRemunerativo) * (1 + t.porcentaje / 100);
          return Math.abs(mes.basicos[c.id] + mes.noRemunerativo - esperado) > 2;
        }).map((c) => c.id);
    check(`comercio ${t.mesId}: las 21 categorías son ${a.mesBase} +${t.porcentaje}% (${a.circular})`, malos.length === 0, malos);
  }
  const cuotas = MESES_COMERCIO.filter((m) => a.bono.meses.includes(m.id)).map((m) => m.asignacionExtraordinaria ?? 0);
  check(
    `comercio ${a.circular}: el bono de $${a.bono.total} se paga entero en ${a.bono.meses.join(" y ")}`,
    cuotas.length === a.bono.meses.length && cuotas.reduce((s, x) => s + x, 0) === a.bono.total,
    cuotas,
  );
}
{
  const conBono = MESES_COMERCIO.filter((m) => (m.asignacionExtraordinaria ?? 0) > 0).map((m) => m.id);
  check(
    "comercio: ningún mes paga un bono que no fije un acuerdo",
    conBono.every((id) => COMERCIO_ACUERDOS.some((a) => a.bono.meses.includes(id))),
    conBono,
  );
}

// Un acuerdo reemplaza al anterior desde `desde`: a partir de ahí no puede quedar un mes con el total viejo.
for (let i = 1; i < COMERCIO_ACUERDOS.length; i++) {
  const nuevo = COMERCIO_ACUERDOS[i];
  const viejo = COMERCIO_ACUERDOS[i - 1];
  const desde = mesC(nuevo.desde);
  const topeViejo = Math.max(...viejo.tramos.map((t) => t.porcentaje));
  const baseVieja = mesC(viejo.mesBase)!;
  const sinReemplazar = MESES_COMERCIO.filter(
    (m) =>
      desde &&
      orden(m) >= orden(desde) &&
      CATEGORIAS_COMERCIO.some(
        (c) =>
          m.basicos[c.id] + m.noRemunerativo <=
          (baseVieja.basicos[c.id] + baseVieja.noRemunerativo) * (1 + topeViejo / 100) + 2,
      ),
  ).map((m) => m.id);
  check(`comercio: desde ${nuevo.desde} no queda ningún mes con la escala del ${viejo.firmado}`, !!desde && sinReemplazar.length === 0, sinReemplazar);
  check(`comercio: ${nuevo.desde} responde al acuerdo del ${nuevo.firmado}`, acuerdoComercioDe(nuevo.desde)?.id === nuevo.id);
}

// Pase de los $120.000 al básico: el total no se mueve y el no remunerativo baja de a $20.000 hasta cero.
{
  const dic = mesC("diciembre-2026");
  const desdeDic = MESES_COMERCIO.filter((m) => dic && orden(m) >= orden(dic));
  // El acuerdo que siga puede reemplazar estos meses: lo de acá vale sólo para los que todavía son del de octubre.
  const pase = desdeDic.filter((m) => acuerdoComercioDe(m.id)?.id === "2026-10");
  const malos: unknown[] = [];
  pase.forEach((m, i) => {
    if (m.noRemunerativo !== 100_000 - 20_000 * i) malos.push([m.id, m.noRemunerativo]);
    for (const c of CATEGORIAS_COMERCIO) {
      if (m.basicos[c.id] + m.noRemunerativo !== dic!.basicos[c.id] + dic!.noRemunerativo) malos.push([m.id, c.id]);
    }
  });
  check(`comercio: de diciembre a ${pase.at(-1)?.id} el total es el mismo y el no remunerativo baja de a $20.000`, malos.length === 0, malos.slice(0, 5));
  check("comercio: la escala llega hasta mayo de 2027, cuando el no remunerativo queda en cero", COMERCIO_ACUERDOS.at(-1)?.id !== "2026-10" || (pase.at(-1)?.id === "mayo-2027" && pase.at(-1)?.noRemunerativo === 0));
  const crono = COMERCIO_INCORPORACION.slice(1);
  check(
    "comercio: el cronograma publicado es el de los meses cargados",
    crono.length === desdeDic.length && crono.every((t, i) => t.etiqueta === desdeDic[i].etiqueta && t.noRemunerativo === desdeDic[i].noRemunerativo),
  );
}

// Valores testigo copiados de la circular ACUERDO 10/2026 (FAECYS, 28/10/2026), páginas 2, 19 y 20 del PDF.
for (const [id, cat, valor] of [
  ["octubre-2026", "maestranza-a", 1_208_674],
  ["noviembre-2026", "vendedor-a", 1_251_067],
  ["diciembre-2026", "vendedor-b", 1_323_091],
  ["enero-2027", "vendedor-b", 1_343_091],
  ["mayo-2027", "maestranza-a", 1_378_222],
] as const) {
  check(`comercio testigo ${id} ${cat} = ${valor}`, mesC(id)?.basicos[cat] === valor, mesC(id)?.basicos[cat]);
}

// ── UOCRA: 76/75 y 577/10 ───────────────────────────────────────────────────
// Factores de cada acuerdo, acumulativos sobre el mes anterior. Junio y agosto no van: suman además la
// absorción de la suma no remunerativa y los cubre check_convenios.ts.
const FACTORES: [string, number][] = [
  ["mayo-2026", 1.018],
  ["julio-2026", 1.02],
  ["septiembre-2026", 1.019],
  ["octubre-2026", 1.018],
  ["noviembre-2026", 1.017],
  ["diciembre-2026", 1.02],
  ["enero-2027", 1.018],
  ["febrero-2027", 1.018],
];
for (const [id, factor] of FACTORES) {
  const i = MESES_UOCRA.findIndex((m) => m.id === id);
  const j = MESES_UOCRA_577.findIndex((m) => m.id === id);
  const malos: unknown[] = [];
  if (i < 1) malos.push("falta en el 76/75");
  else {
    for (const c of CATEGORIAS_UOCRA) {
      for (const z of ZONAS_UOCRA) {
        const de = (k: number) =>
          c.id === "sereno" ? MESES_UOCRA[k].serenoMensual[z.id] : MESES_UOCRA[k].jornales[c.id][z.id];
        if (Math.abs(de(i) - de(i - 1) * factor) > (c.id === "sereno" ? 4 : 2)) malos.push([c.id, z.id, de(i)]);
      }
    }
  }
  if (j < 1) malos.push("falta en el 577/10");
  else {
    for (const r of RAMAS_UOCRA_577) {
      for (const c of CATEGORIAS_UOCRA_577) {
        for (const z of ZONAS_UOCRA) {
          const de = (k: number) => MESES_UOCRA_577[k].jornales[r.id][c.id][z.id];
          if (Math.abs(de(j) - de(j - 1) * factor) > 3) malos.push([r.id, c.id, z.id, de(j)]);
        }
      }
    }
  }
  check(`uocra ${id}: las 68 celdas (76/75 y 577/10) son el mes anterior × ${factor}`, malos.length === 0, malos.slice(0, 5));
}
console.log(fallas === 0 ? "\nTODO OK" : `\n${fallas} FALLAS`);
process.exit(fallas === 0 ? 0 : 1);
