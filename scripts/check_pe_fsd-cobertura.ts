// El detector del monto máximo de cobertura del FSD lee https://fsd.org.pe/cobertura/. Hasta noviembre
// de 2026 la página decía "para el periodo Setiembre – Noviembre 2026"; el 28/12/2026 decía "para el
// periodo Diciembre 2026 – Febrero 2027", con el año en los dos meses: el regex dejó de encontrarlo y
// la serie quedó en septiembre aunque el trimestre nuevo estaba publicado.
import "./sin-server-only";
import { detectores } from "../src/paises/pe/fuentes";
import type { Http } from "../src/motor/tipos";

let fallas = 0;
const ok = (c: boolean, q: string) => (c ? console.log(`OK   ${q}`) : (fallas++, console.error(`✗ ${q}`)));

const det = detectores.find((d) => d.id === "pe.fsd-cobertura")!;
const con = (html: string): Http => ({ texto: async () => html, json: async () => ({}) }) as unknown as Http;

(async () => {
  const nuevo = `<p><span style="color: #737e86;">El monto máximo de cobertura (MMC) es</span></p>
<h1 style="font-weight: 600;">S/ 125,100</h1>
<p><b><span style="color: #737e86;">para el periodo Diciembre 2026 – Febrero 2027</span></b></p></div>`;
  const r = (await det.traer(con(nuevo))) as { fecha: string; valor: number }[] | null;
  ok(JSON.stringify(r) === JSON.stringify([{ fecha: "2026-12-01", valor: 125100 }]), `formato nuevo: diciembre 2026, S/ 125 100 (vino ${JSON.stringify(r)})`);

  const viejo = `<p>El monto máximo de cobertura (MMC) es</p><h1>S/ 123,000</h1><p><b>para el periodo Setiembre – Noviembre 2026</b></p>`;
  const r2 = (await det.traer(con(viejo))) as { fecha: string; valor: number }[] | null;
  ok(JSON.stringify(r2) === JSON.stringify([{ fecha: "2026-09-01", valor: 123000 }]), "formato viejo: sigue leyendo");

  const cruza = `<p>El monto máximo de cobertura (MMC) es</p><h1>S/ 120,000</h1><p>para el periodo Diciembre – Febrero 2026</p>`;
  const r3 = (await det.traer(con(cruza))) as { fecha: string; valor: number }[] | null;
  ok(JSON.stringify(r3) === JSON.stringify([{ fecha: "2025-12-01", valor: 120000 }]), "un solo año que cruza: el primer mes es del año anterior");

  ok((await det.traer(con("<p>Miembros y Coberturas</p>"))) === null, "sin el dato: null, nunca un valor inventado");

  if (fallas) {
    console.error(`check_pe_fsd-cobertura: ${fallas} falla(s)`);
    process.exit(1);
  }
  console.log("check_pe_fsd-cobertura: OK");
})();
