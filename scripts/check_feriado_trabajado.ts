// Feriado trabajado (/feriado-trabajado): la cuenta de los arts. 155, 166, 168 y 169 de la LCT y el
// calendario que dice qué días van dobles.

import { readFileSync } from "node:fs";
import { LCT_FERIADOS } from "../src/data/dia-empleado-comercio";
import { calcularFeriado } from "../src/lib/feriado-trabajado";
import { proximosFeriados, sePagaDoble } from "../src/lib/feriados";

let fallas = 0;
function check(nombre: string, cond: boolean, detalle?: unknown) {
  if (cond) console.log(`OK   ${nombre}`);
  else {
    fallas++;
    console.error(`FAIL ${nombre}`, detalle ?? "");
  }
}
const igual = (a: number, b: number) => Math.abs(a - b) < 0.01;

// Ejemplos publicados por iProfesional el 24/12/2026, con el divisor 25 de los arts. 155 y 169.
for (const [sueldo, adicional] of [
  [800_000, 32_000],
  [1_200_000, 48_000],
  [1_500_000, 60_000],
  [2_000_000, 80_000],
]) {
  const r = calcularFeriado({ forma: "mes", monto: sueldo, feriados: 1 });
  check(`sueldo de ${sueldo}: el feriado suma ${adicional}`, igual(r.aCobrar, adicional) && r.sinTrabajar === 0, r);
}

const dia = calcularFeriado({ forma: "dia", monto: 50_000, feriados: 1 });
check("por día: trabajado va doble y sin trabajar va simple", igual(dia.aCobrar, 100_000) && igual(dia.sinTrabajar, 50_000), dia);

const hora = calcularFeriado({ forma: "hora", monto: 6_000, horasPorDia: 8, feriados: 2 });
check("por hora: 2 feriados de 8 horas a $6.000", igual(hora.aCobrar, 192_000) && igual(hora.valorDia, 48_000), hora);

const mes = calcularFeriado({ forma: "mes", monto: 1_000_000, feriados: 1 });
check("en mano: 17 % de aportes", igual(mes.enMano, 33_200), mes);

const proximos = proximosFeriados("2026-12-24", 6);
check(
  "desde el 24/12/2026: Navidad, Año Nuevo, Carnaval, Memoria y Jueves Santo",
  proximos.map((f) => f.fecha).join() === "2026-12-25,2027-01-01,2027-02-08,2027-02-09,2027-03-24,2027-03-25",
  proximos,
);
check(
  "el Jueves Santo es no laborable (simple) y los demás van dobles",
  proximos.map((f) => sePagaDoble(f.tipo)).join() === "true,true,true,true,true,false",
  proximos.map((f) => f.tipo),
);
check("el mismo día del feriado todavía aparece", proximosFeriados("2026-12-25", 1)[0]?.fecha === "2026-12-25");
check(
  "los puentes turísticos no van dobles",
  proximosFeriados("2026-12-07", 1).every((f) => f.tipo === "turistico" && !sePagaDoble(f.tipo)),
);

check("cita del art. 166", LCT_FERIADOS.art166.includes("cobrarán la remuneración normal de los días laborables más una cantidad igual"));
check("cita del art. 167", LCT_FERIADOS.art167.includes("percibirán el salario simple"));
check("cita del art. 168", LCT_FERIADOS.art168.includes("cuarenta y ocho (48) horas o seis (6) jornadas"));

const lee = (r: string) => readFileSync(r, "utf8");
check("está en el sitemap", lee("src/app/sitemap.ts").includes("/feriado-trabajado`"));
check("está en la navegación", lee("src/data/navegacion.ts").includes('href: "/feriado-trabajado"'));
check("está en llms.txt", lee("public/llms.txt").includes("https://calcular.ar/feriado-trabajado"));
for (const origen of ["horas-extras", "dia-del-empleado-de-comercio", "convenios/comercio"]) {
  check(`la enlaza /${origen}`, lee(`src/app/(ar)/${origen}/page.tsx`).includes("/feriado-trabajado"));
}

console.log(fallas === 0 ? "\nTODO OK" : `\n${fallas} FALLAS`);
process.exit(fallas === 0 ? 0 : 1);
