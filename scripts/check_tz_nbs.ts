// El detector de la inflación de Tanzania lee la portada del NBS. El 30/11/2026 la portada pasó de
// "Annual Headline Inflation Rate for September, 2026 ... 4.3%" a un banner con el valor en otro <span>:
// el regex dejó de encontrarlo y la serie quedó en septiembre aunque octubre estaba publicado.
import "./sin-server-only";
import { detectores } from "../src/paises/tz/fuentes";
import type { Http } from "../src/motor/tipos";

let fallas = 0;
const ok = (c: boolean, q: string) => (c ? console.log(`OK   ${q}`) : (fallas++, console.error(`✗ ${q}`)));

const det = detectores.find((d) => d.id === "tz.inflation-nbs")!;
const con = (html: string): Http => ({ texto: async () => html, json: async () => ({}) }) as unknown as Http;

(async () => {
  const banner = `<a href="https://www.nbs.go.tz/statistics/topic/consumer-price-index-2026" class="d-inline-block pr-5"> <span class="fa fa-asterisk px-3 text-warning"> </span> <span class="text-warning"> Inflation Rate for October, 2026: </span> <span class="bold-600 text-warning"> 4.2% </span> </a>`;
  const r = (await det.traer(con(banner))) as { fecha: string; valor: number }[] | null;
  ok(JSON.stringify(r) === JSON.stringify([{ fecha: "2026-10-01", valor: 4.2 }]), `banner nuevo: octubre 4,2 % (vino ${JSON.stringify(r)})`);

  const viejo = `<p>The Annual Headline Inflation Rate for September, 2026 has remained at 4.3 percent</p>`;
  const r2 = (await det.traer(con(viejo))) as { fecha: string; valor: number }[] | null;
  ok(JSON.stringify(r2) === JSON.stringify([{ fecha: "2026-09-01", valor: 4.3 }]), "formato viejo: sigue leyendo");

  ok((await det.traer(con("<p>Population census results</p>"))) === null, "sin el dato: null, nunca un valor inventado");

  if (fallas) {
    console.error(`check_tz_nbs: ${fallas} falla(s)`);
    process.exit(1);
  }
  console.log("check_tz_nbs: OK");
})();
