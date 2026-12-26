// El 1 de enero ningún título puede quedar diciendo el año anterior. Un 20xx escrito a mano se ve bien
// hasta el 31 de diciembre y al día siguiente deja a todo el sitio como «del año pasado» en Google.
process.env.CALCULAR_HOY = "2027-01-04";

import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const RAIZ = process.env.CALCULAR_RAIZ ?? process.cwd();
const AR = path.join(RAIZ, "src/app/(ar)");

// Rutas cuyo año es parte del tema (una norma, un acuerdo, un período fiscal), no la fecha de la página.
const DEL_TEMA = [
  /^blog\/(aumento-comercio-agosto-2026|nuevo-recibo-de-sueldo-2026|que-hacer-con-el-aguinaldo-2026|estatutos-laborales-derogados-2027)$/,
  /^indemnizacion-(por-clientela|periodista)$/,
];

let mal = 0;
let ok = 0;
function check(nombre: string, cond: boolean, detalle = "") {
  if (cond) ok++;
  else {
    mal++;
    console.error(`FALLA ${nombre}${detalle ? `: ${detalle}` : ""}`);
  }
}

function* paginas(dir: string): Generator<string> {
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) yield* paginas(p);
    else if (n === "page.tsx" || n === "layout.tsx") yield p;
  }
}

const HOY_REAL = new Date().getUTCFullYear();
const ANIO = new RegExp(`(?<![\\d/.-])(${HOY_REAL}|${HOY_REAL + 1})(?![\\d-])`);
// «6 de marzo de 2026», «agosto 2026» o «qué cambió en 2026» son hechos fechados: no envejecen.
const FECHADO =
  /\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)( de)? 20\d\d|(cambi[oó]|eliminados)[^.]*\ben 20\d\d|\b(antes de|desde) 20\d\d/gi;
const escritoAMano = (t: string) => ANIO.test(t.replace(FECHADO, "")) && !NORMA.test(t);
const CLAVE = /^\s*(title|titulo|headline|name|nombre|q)\s*:\s*["`]([^"`]*)["`]/;
const CONSTANTE = /^\s*(?:export )?const \w*(?:titulo|title)\w* *= *["`]([^"`]*)["`]/i;
const NORMA = /\b(Ley|Decreto|Resoluci[oó]n|Disposici[oó]n|RG|Circular|Acuerdo|acuerdo|B\.O\.|paritaria|reforma|Reforma|DNU|Bolet[ií]n)\b/;

async function main() {
  let miradas = 0;
  for (const p of paginas(AR)) {
    const ruta = path.relative(AR, path.dirname(p)).split(path.sep).join("/");
    if (DEL_TEMA.some((r) => r.test(ruta))) continue;
    miradas++;
    const t = readFileSync(p, "utf8");
    t.split(/\r?\n/).forEach((l, i) => {
      const texto = CLAVE.exec(l)?.[2] ?? CONSTANTE.exec(l)?.[1];
      if (texto && escritoAMano(texto)) check(`/${ruta}:${i + 1} con el año escrito a mano`, false, texto);
    });
    for (const h of t.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g))
      if (escritoAMano(h[1])) check(`/${ruta} con el año escrito a mano en el H1`, false, h[1].trim());
    const fijo = /^(?:export )?const \w*anio\w* *(?:: *number *)?= *20\d\d/im.exec(t);
    if (fijo) check(`/${ruta} con el año en una constante`, false, fijo[0]);
  }
  check("se miraron todas las páginas", miradas > 100, String(miradas));

  const { anioAR } = await import("../src/lib/hoy");
  check("anioAR sigue al calendario", anioAR() === 2027, String(anioAR()));

  const { proximaCuota, listaDeDias, diaSemanaYMes } = await import("../src/lib/aguinaldo-fechas");
  const dic = proximaCuota("2026-12-24");
  check("el 24/12 todavía es la cuota de diciembre", dic.vencimientoISO === "2026-12-18" && dic.topeISO === "2026-12-24", JSON.stringify(dic));
  check("los cuatro días de diciembre", listaDeDias(dic.toleranciaISO) === "21, 22, 23 y 24 de diciembre", listaDeDias(dic.toleranciaISO));
  const jun = proximaCuota("2026-12-25");
  check("desde el 25/12 es la de junio de 2027", jun.vencimientoISO === "2027-06-30" && jun.topeISO === "2027-07-06", JSON.stringify(jun));
  check("junio cae miércoles", diaSemanaYMes(jun.vencimientoISO) === "miércoles 30 de junio", diaSemanaYMes(jun.vencimientoISO));

  const { GANANCIAS_ANIO, GANANCIAS_SEMESTRE, GANANCIAS_VIGENCIA } = await import("../src/data/ganancias");
  check(
    "el semestre de Ganancias sale de la escala cargada",
    GANANCIAS_VIGENCIA.includes(String(GANANCIAS_ANIO)) && GANANCIAS_SEMESTRE === `${GANANCIAS_VIGENCIA.startsWith("1") ? "primer" : "segundo"} semestre de ${GANANCIAS_ANIO}`,
    GANANCIAS_SEMESTRE,
  );

  const { PRODUCTOS } = await import("../src/lib/mp");
  for (const p of Object.values(PRODUCTOS))
    if (p.slug !== "informe-ganancias") check(`${p.slug} sin año en el nombre`, !ANIO.test(`${p.titulo} ${p.tituloCorto}`), p.titulo);

  console.log(`${ok} OK, ${mal} fallas`);
  process.exit(mal ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
