// Un link compartido o un cálculo guardado hace meses trae las claves de los controles que había entonces. Si un
// control cambia de tipo y nadie traduce la clave, el link abre con la opción por defecto y muestra otro importe.
import { readFileSync } from "node:fs";
import { RANGOS } from "../src/data/aportes-casas-particulares";
import { PERIODICIDADES_ALQUILER } from "../src/data/inflacion";
import { traducirClavesViejas, type Campos } from "../src/lib/formulario";

let ok = 0;
let mal = 0;
function check(nombre: string, cond: boolean, detalle: unknown = "") {
  if (cond) ok++;
  else {
    mal++;
    console.error(`FALLA ${nombre}: ${JSON.stringify(detalle)}`);
  }
}

const abrir = (viejo: Omit<Campos, "v">, ...controles: string[]) => traducirClavesViejas({ v: 1, ...viejo }, (k) => controles.includes(k));

const NOMBRES: Record<string, string> = { 3: "Trimestral", 4: "Cuatrimestral", 6: "Semestral", 12: "Anual" };
for (const n of PERIODICIDADES_ALQUILER) {
  const r = abrir({ c: { "#alquiler-inicial": "500000" }, a: [`b:${NOMBRES[n]} (${n} meses)`] }, "r:cada-cuanto");
  check(`alquiler: el link viejo de cada ${n} meses`, r.c["r:cada-cuanto"] === String(n) && r.c["#alquiler-inicial"] === "500000" && r.a === undefined, r);
}
for (const [viejo, nuevo] of [["b:Con retiro", "con-retiro"], ["b:Sin retiro", "sin-retiro"]]) {
  const r = abrir({ c: { "#hs": "30" }, a: [viejo] }, "r:modalidad", "#hs");
  check(`casas particulares: ${viejo}`, r.c["r:modalidad"] === nuevo && r.c["#hs"] === "30" && r.a === undefined, r);
}
check("veteranos: los derechohabientes", abrir({ c: { "s:#vet-quien": "derechohabientes" } }, "r:vet-quien").c["r:vet-quien"] === "derechohabientes");
for (const r of RANGOS)
  for (const hs of [r.desde, (r.hasta ?? 48) - 1]) {
    const c = abrir({ c: { "#hs": String(hs) } }, "r:horas-aportes").c;
    check(`aportes: ${hs} horas son ${r.id}`, c["r:horas-aportes"] === r.id && !("#hs" in c), c);
  }
const ajeno: Campos = { v: 1, c: { "#hs": "30", "#sueldo": "1" }, a: ["b:Sumar un hijo"] };
check("en una página sin esos controles no toca nada", JSON.stringify(traducirClavesViejas(ajeno, () => false)) === JSON.stringify(ajeno));
check("si el link ya trae la clave nueva, manda la nueva", abrir({ c: { "r:cada-cuanto": "12" }, a: ["b:Trimestral (3 meses)"] }, "r:cada-cuanto").c["r:cada-cuanto"] === "12");

for (const [archivo, nombre] of [
  ["CalculadoraAlquiler", "cada-cuanto"],
  ["CalculadoraCasasParticulares", "modalidad"],
  ["CalculadoraVeteranos", "vet-quien"],
  ["CalculadoraAportesCasas", "horas-aportes"],
])
  check(`${archivo} sigue teniendo «${nombre}»`, readFileSync(`src/components/${archivo}.tsx`, "utf8").includes(`nombre="${nombre}"`), "si cambió, traducí también esta clave en CLAVES_VIEJAS");

console.log(`${ok} OK, ${mal} fallas`);
process.exit(mal ? 1 : 0);
