// El ΔΤΚ de Grecia sale de la planilla de la ΕΛΣΤΑΤ (scripts/fixtures/gr-dtk-2026-10.xlsx, bajada
// el 30/11/2026). Antes el detector era "manual" porque el Http sólo leía texto y la serie quedaba en
// septiembre con octubre publicado.
import { readFileSync } from "node:fs";
import path from "node:path";
import { cargarSheetJS, dtkElstat, puntosDtk } from "../src/paises/gr/dtk";
import type { Http } from "../src/motor/tipos";

let fallas = 0;
const ok = (c: boolean, q: string) => (c ? console.log(`OK   ${q}`) : (fallas++, console.error(`✗ ${q}`)));

(async () => {
  const bytes = new Uint8Array(readFileSync(path.join(__dirname, "fixtures", "gr-dtk-2026-10.xlsx")));
  const X = await cargarSheetJS();
  const p = puntosDtk(X, bytes);
  const de = (f: string) => p.find((x) => x.fecha === f)?.valor;
  ok(de("2026-09-01") === 128.2234, `septiembre 2026 coincide con la serie publicada (${de("2026-09-01")})`);
  ok(de("2026-10-01") === 129.1758, `octubre 2026 = 129,1758 (${de("2026-10-01")})`);
  ok(p.at(-1)?.fecha === "2026-10-01", "el último punto es octubre: noviembre y diciembre vienen vacíos");
  ok(de("1959-01-01") !== undefined, "lee los bloques viejos también");

  const html = `<a href="https://www.statistics.gr:443/el/statistics?p_p_id=x&amp;documentID=114838&amp;locale=el" target="_blank">04. Μηνιαια Εξέλιξη Γενικου ΔΤΚ (2020=100,0) (Ιανουαρίου 1959 - Οκτωβρίου 2026)</a>`;
  let pedido = "";
  const http = { texto: async () => html, json: async () => ({}), binario: async (u: string) => ((pedido = u), bytes) } as unknown as Http;
  const r = await dtkElstat(http, "https://www.statistics.gr/el/statistics/-/publication/DKT87/-");
  ok(pedido.includes("documentID=114838&locale=el"), "baja la planilla del link «04.» con los &amp; resueltos");
  ok(r?.at(-1)?.valor === 129.1758, "el detector devuelve octubre");
  ok((await dtkElstat({ texto: async () => html, json: async () => ({}) } as unknown as Http, "https://x")) === null, "sin Http.binario devuelve null, nunca un valor inventado");

  if (fallas) {
    console.error(`check_gr_dtk: ${fallas} falla(s)`);
    process.exit(1);
  }
  console.log("check_gr_dtk: OK");
})();
