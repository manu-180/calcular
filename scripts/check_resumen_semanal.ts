// El resumen de los lunes: cada novedad viaja una sola vez, y una semana sin cambios no manda nada.
import { newsletterEmailHtml } from "../src/lib/email";
import { NOVEDADES, fechaEnElSitio } from "../src/lib/novedades";
import { resumenDeLaSemana } from "../src/lib/resumen-semanal";

let ok = 0;
let mal = 0;
function check(nombre: string, cond: boolean, detalle: unknown = "") {
  if (cond) ok++;
  else {
    mal++;
    console.error(`FALLA ${nombre}: ${typeof detalle === "string" ? detalle : JSON.stringify(detalle)}`);
  }
}

const lunes = (iso: string, semanas: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + semanas * 7 * 86_400_000).toISOString().slice(0, 10);
const fechas = NOVEDADES.map(fechaEnElSitio).sort();
let l = "2026-07-20";
const fin = lunes(fechas.at(-1)!, 2);
let contadas = 0;
let vacias = 0;
for (; l <= fin; l = lunes(l, 1)) {
  const r = resumenDeLaSemana(l);
  const enLaSemana = NOVEDADES.filter((n) => fechaEnElSitio(n) >= lunes(l, -1) && fechaEnElSitio(n) < l).length;
  if (!r) {
    vacias++;
    check(`${l}: sin resumen sólo si no hubo novedades`, enLaSemana === 0, enLaSemana);
    continue;
  }
  contadas += r.items.length + r.quedan;
  check(`${l}: cuenta todas`, r.items.length + r.quedan === enLaSemana, { r: r.items.length + r.quedan, enLaSemana });
  check(`${l}: hasta seis`, r.items.length <= 6);
  check(`${l}: el asunto entra en la bandeja`, r.asunto.length <= 110 && !/undefined/.test(r.asunto), r.asunto);
  check(`${l}: cada una lleva a su página`, r.items.every((i) => /^https:\/\/calcular\.ar\/[a-z]/.test(i.url)), r.items.map((i) => i.url));
  const html = newsletterEmailHtml({ resumen: r, ipcMes: "noviembre 2026", ipcPct: "1.5", tnaPct: "24.50", unsubToken: "t" });
  check(`${l}: el mail sale entero`, !/undefined|NaN|\[object/.test(html) && html.includes("/api/unsubscribe?t=t"));
}
const desdeElPrimero = NOVEDADES.filter((n) => fechaEnElSitio(n) >= "2026-07-13").length;
check("ninguna novedad se pierde ni se repite", contadas === desdeElPrimero, { contadas, desdeElPrimero });
check("hay semanas en las que no se escribe", vacias > 0, vacias);
// El lunes sale de la novedad: scripts/fechar_carga.mjs le cambia la fecha el día del merge.
const cargaUocra = fechaEnElSitio(NOVEDADES.find((n) => n.id === "uocra-acuerdo-2026-12-15")!);
let lunesUocra = "2026-07-20";
while (lunesUocra <= cargaUocra) lunesUocra = lunes(lunesUocra, 1);
const uocra = resumenDeLaSemana(lunesUocra);
check("primero lo que mueve un sueldo, con su planilla", Boolean(uocra && /UOCRA|Comercio/.test(uocra.asunto) && uocra.oferta), uocra?.asunto);

console.log(`${ok} OK, ${mal} fallas`);
process.exit(mal ? 1 : 0);
