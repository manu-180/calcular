// El FSD cambió el texto del periodo en diciembre de 2026: antes "Setiembre – Noviembre 2026", ahora
// "Diciembre 2026 – Febrero 2027" (https://fsd.org.pe/cobertura/, leído el 15/12/2026). El parser
// viejo esperaba un solo año al final y la serie pe.fsd-cobertura quedó en 2026-09-01.
import { coberturaFsd } from "../src/paises/pe/fuentes";
import type { Http } from "../src/motor/tipos";

let fallas = 0;
const ok = (c: boolean, q: string) => (c ? console.log(`OK   ${q}`) : (fallas++, console.error(`✗ ${q}`)));
const con = (html: string) => ({ texto: async () => html, json: async () => ({}) }) as unknown as Http;

// Pedazo del HTML de hoy, tal cual.
const HOY = `<p><span style="color: #737e86;">El monto máximo de cobertura (MMC) es</span></p>
<h1 style="font-weight: 600;">S/ 125,100</h1>
<p><b><span style="color: #737e86;">para el periodo Diciembre 2026 – Febrero 2027</span></b></p></div>`;

const ANTES = `<p><span>El monto máximo de cobertura (MMC) es</span></p>
<h1>S/ 123,000</h1>
<p><b><span>para el periodo Setiembre – Noviembre 2026</span></b></p>`;

(async () => {
  const hoy = await coberturaFsd(con(HOY));
  ok(hoy?.length === 1 && hoy[0].fecha === "2026-12-01" && hoy[0].valor === 125100, `diciembre 2026 – febrero 2027 = S/ 125,100 desde 2026-12-01 (${JSON.stringify(hoy)})`);

  const antes = await coberturaFsd(con(ANTES));
  ok(antes?.[0].fecha === "2026-09-01" && antes[0].valor === 123000, `el formato viejo sigue andando (${JSON.stringify(antes)})`);

  const cruce = await coberturaFsd(con(ANTES.replace("123,000", "125,100").replace("Setiembre – Noviembre 2026", "Diciembre – Febrero 2027")));
  ok(cruce?.[0].fecha === "2026-12-01", `con un solo año, diciembre es del año anterior (${JSON.stringify(cruce)})`);

  ok((await coberturaFsd(con("<p>Página en mantenimiento</p>"))) === null, "sin el texto devuelve null, nunca un valor inventado");

  if (fallas) {
    console.error(`check_pe_fsd-cobertura: ${fallas} falla(s)`);
    process.exit(1);
  }
  console.log("check_pe_fsd-cobertura: OK");
})();
