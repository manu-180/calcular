// Asienta en revenue_events un ingreso que no llega por webhook: comisiones de afiliados (Wise y Deel
// pagan por Partnerize/PartnerStack; Mercado Pago y Cocos acreditan en la cuenta) y el pago mensual de
// AdSense. Es lo que lee el panel de ingresos (ca_panel_ingresos) y el Centro de Comando.
//
//   envkit run --only SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY -- npx tsx scripts/asentar-ingreso.ts \
//     --fuente afiliado-wise --monto 40 --moneda USD --nota "Partnerize nov-2026, 4 cuentas"
//
// --seco muestra la fila sin escribirla. Una devolución o un contracargo va con monto negativo.
import { SOCIOS_AR } from "../src/lib/patrocinados";

const FUENTES = ["adsense", "afiliado-wise", "afiliado-deel", ...SOCIOS_AR.map((s) => `afiliado-${s}`)];
const MONEDAS = ["ARS", "USD", "GBP", "EUR"];

function arg(nombre: string): string | undefined {
  const i = process.argv.indexOf(`--${nombre}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

const fuente = arg("fuente") ?? "";
const monto = Number(arg("monto"));
const moneda = (arg("moneda") ?? "ARS").toUpperCase();
const nota = arg("nota") ?? null;
const seco = process.argv.includes("--seco");

const errores = [
  !FUENTES.includes(fuente) && `--fuente tiene que ser una de: ${FUENTES.join(", ")}`,
  (!Number.isFinite(monto) || monto === 0) && "--monto tiene que ser un número distinto de 0",
  !MONEDAS.includes(moneda) && `--moneda tiene que ser una de: ${MONEDAS.join(", ")}`,
].filter(Boolean);
if (errores.length) {
  console.error(errores.join("\n"));
  process.exit(1);
}

const fila = { project_slug: "calcular-ar", source: fuente, amount: monto, currency: moneda, note: nota };

async function main() {
  if (seco) {
    console.log("--seco:", fila);
    return;
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (correr con envkit run).");
    process.exit(3);
  }
  const r = await fetch(`${url}/rest/v1/revenue_events`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(fila),
  });
  const cuerpo = await r.text();
  if (!r.ok) {
    console.error(`No se asentó (${r.status}): ${cuerpo}`);
    process.exit(2);
  }
  console.log("Asentado:", cuerpo);
}

main();
