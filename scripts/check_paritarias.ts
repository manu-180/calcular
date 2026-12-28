// /paritarias arma la tira de aumentos con las escalas cargadas: si alguien carga un mes nuevo sin su
// aumento, la página diría «a firmar» sobre un mes que ya tiene acuerdo.
import { ESCALAS_POR_MES } from "../src/data/casas-particulares";
import { CATEGORIAS_CAMIONEROS, MESES_CAMIONEROS, basicoCamioneros } from "../src/data/convenios/camioneros";
import { MESES_COMERCIO } from "../src/data/convenios/comercio";
import { MESES_UOCRA } from "../src/data/convenios/uocra";
import { reunionDeComercio } from "../src/lib/convenios";
import { periodoDeMes } from "../src/lib/hoy";
import { productoPorSlug } from "../src/lib/mp";
import { contraLosPrecios, mesesDeLaTira, paritarias, ultimoConAcuerdo } from "../src/lib/paritarias";

let ok = 0;
let mal = 0;
function check(nombre: string, cond: boolean, detalle: unknown = "") {
  if (cond) ok++;
  else {
    mal++;
    console.error(`FALLA ${nombre}: ${typeof detalle === "string" ? detalle : JSON.stringify(detalle)}`);
  }
}
const suba = (a: number, b: number) => (a / b - 1) * 100;

for (const [nombre, meses] of [["UOCRA", MESES_UOCRA], ["Camioneros", MESES_CAMIONEROS]] as const)
  for (const m of meses)
    if (periodoDeMes(m) >= "2026-09")
      check(`${nombre} ${m.id} tiene aumentoPct`, typeof m.aumentoPct === "number", "cargá el aumento del acuerdo junto con la escala");

MESES_UOCRA.forEach((m, i) => {
  if (m.aumentoPct === undefined || i === 0) return;
  for (const c of ["oficial-especializado", "oficial", "medio-oficial", "ayudante"] as const) {
    const real = suba(m.jornales[c].a, MESES_UOCRA[i - 1].jornales[c].a);
    check(`UOCRA ${m.id} ${c}: el aumento reproduce la tabla`, Math.abs(real - m.aumentoPct) < 0.06, { real, dicho: m.aumentoPct });
  }
});
MESES_CAMIONEROS.forEach((m, i) => {
  if (m.aumentoPct === undefined || i === 0) return;
  const incorpora = /incorporan? al básico/.test(m.cambios);
  for (const c of CATEGORIAS_CAMIONEROS) {
    const real = suba(basicoCamioneros(m.id, c.id)!, basicoCamioneros(MESES_CAMIONEROS[i - 1].id, c.id)!);
    check(`Camioneros ${m.id} ${c.id}: el aumento reproduce la planilla`, incorpora ? real > m.aumentoPct : Math.abs(real - m.aumentoPct) < 0.06, { real, dicho: m.aumentoPct });
  }
});

for (const hoy of ["2026-12-24", "2027-01-04", "2027-03-02", "2027-04-20", "2027-08-01"]) {
  const filas = paritarias(hoy);
  check(`${hoy}: los cuatro gremios`, filas.length === 4);
  const tira = mesesDeLaTira(hoy);
  check(`${hoy}: seis meses y el de hoy tercero`, tira.length === 6 && tira[2] === hoy.slice(0, 7), tira);
  for (const f of filas) {
    const texto = `${f.gremio} ${f.convenio} ${f.acuerdo} ${f.proxima} ${f.sueldo}`;
    check(`${hoy} ${f.id}: texto entero`, !/undefined|NaN|null|\bInvalid\b/.test(texto) && !/[—–]/.test(texto), texto);
    check(`${hoy} ${f.id}: fuente oficial`, /^https:\/\/(www\.)?(faecys\.org\.ar|camarco\.org\.ar|fadeeac\.org\.ar|boletinoficial\.gob\.ar)\//.test(f.fuente.url), f.fuente.url);
    check(`${hoy} ${f.id}: la planilla existe`, Boolean(productoPorSlug(f.planilla)?.rutaLanding), f.planilla);
    check(`${hoy} ${f.id}: aumentos creíbles`, [...f.aumentos.values()].every((n) => n > 0 && n < 15), [...f.aumentos]);
  }
}
const hoy = new Map(paritarias("2026-12-24").map((f) => [f.id, f]));
check("Comercio llega a diciembre y enero queda a firmar", ultimoConAcuerdo(hoy.get("comercio")!) === "2026-12" && !hoy.get("comercio")!.aumentos.has("2027-01"));
check("los tramos de Comercio suman el acuerdo", ["2026-10", "2026-11", "2026-12"].every((p) => hoy.get("comercio")!.aumentos.get(p) === 1.9));
check("casas llega al último mes publicado", ultimoConAcuerdo(hoy.get("casas")!) === ESCALAS_POR_MES.at(-1)!.id);
const enero = new Map(paritarias("2027-01-04").map((f) => [f.id, f]));
check("en enero Comercio ya no promete la reunión como futura", !/^Se vuelven a reunir/.test(enero.get("comercio")!.proxima), enero.get("comercio")!.proxima);
check("en enero casas dice que sigue la escala vieja", ESCALAS_POR_MES.at(-1)!.id >= "2027-01" || /se sigue pagando/.test(enero.get("casas")!.proxima), enero.get("casas")!.proxima);

const febrero = new Map(paritarias("2027-02-23").map((f) => [f.id, f]));
check("pasada la reunión de UOCRA no cita una comprobación anterior a la reunión", /se reunía el 22 de febrero de 2027/.test(febrero.get("uocra")!.proxima) && !/2026/.test(febrero.get("uocra")!.proxima), febrero.get("uocra")!.proxima);
const mirado = new Map(paritarias("2027-02-25", "2027-02-24").map((f) => [f.id, f]));
check("si la fuente se miró después, dice qué día", /al 24 de febrero de 2027 el acuerdo todavía no se publicó/.test(mirado.get("uocra")!.proxima), mirado.get("uocra")!.proxima);
check("Comercio: la reunión se anuncia hasta fin de enero y después se dice que no hubo acuerdo", /vuelven a reunir/.test(reunionDeComercio("2027-01-31")) && /tenían que reunirse .*todavía no se publicó/.test(reunionDeComercio("2027-02-01")));
check("Comercio dice sobre qué mes se cuentan sus aumentos", /sobre el total de septiembre de 2026/.test(hoy.get("comercio")!.sueldo), hoy.get("comercio")!.sueldo);

const p = contraLosPrecios();
check("la comparación tiene los tres gremios y números creíbles", p.gremios.length === 3 && p.inflacion > 0 && p.gremios.every((g) => g.aumento > 0 && g.aumento < 200), p);
const vb = (id: string) => { const m = MESES_COMERCIO.find((x) => x.id === id)!; return m.basicos["vendedor-b"] + m.noRemunerativo; };
if (p.hasta === "2026-11") check("Comercio de abril a noviembre", Math.abs(p.gremios.find((g) => g.id === "comercio")!.aumento - suba(vb("noviembre-2026"), vb("abril-2026"))) < 1e-9);

console.log(`${ok} OK, ${mal} fallas`);
process.exit(mal ? 1 : 0);
