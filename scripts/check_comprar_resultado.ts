// La oferta debajo del resultado sólo va directo a MercadoPago si la calculadora de esa página guarda
// los datos del MISMO producto (recordarDatosCompra). Si no, el comprador paga y recibe el informe sin
// sus números. Correr con: npx tsx scripts/check_comprar_resultado.ts
// Por qué: docs/decisiones/comprar-desde-resultado.md.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const leer = (r: string) => readFileSync(path.join(raiz, r), "utf8");

let fallas = 0;
const ok = (cond: boolean, msg: string) => {
  if (!cond) {
    fallas++;
    console.error("✗", msg);
  }
};

// oferta → calculadora que la muestra y el slug que tiene que guardar.
const DIRECTAS: { oferta: string; calculadora: string; slug: RegExp }[] = [
  { oferta: "src/components/informe-indemnizacion/OfertaInforme.tsx", calculadora: "src/components/CalculadoraIndemnizacion.tsx", slug: /recordarDatosCompra\(SLUG_INFORME/ },
  { oferta: "src/components/CuotaInformeCTA.tsx", calculadora: "src/components/CalculadoraCuotaAlimentaria.tsx", slug: /recordarDatosCompra\(SLUG_INFORME/ },
  { oferta: "src/components/informe-credito-laboral/CreditoInformeCTA.tsx", calculadora: "src/components/CalculadoraActualizacionCreditos.tsx", slug: /recordarDatosCompra\(SLUG_INFORME/ },
  { oferta: "src/components/informe-ganancias/OfertaCTA.tsx", calculadora: "src/components/CalculadoraGanancias.tsx", slug: /recordarDatosCompra\(SLUG_INFORME/ },
  { oferta: "src/components/AlquilerPlanillaCTA.tsx", calculadora: "src/components/CalculadoraAlquiler.tsx", slug: /recordarDatosCompra\("planilla-alquileres"/ },
];

for (const d of DIRECTAS) {
  const oferta = leer(d.oferta);
  ok(oferta.includes("<ComprarDesdeResultado"), `${d.oferta}: la oferta debería comprar directo con ComprarDesdeResultado`);
  ok(d.slug.test(leer(d.calculadora)), `${d.calculadora}: no guarda los datos del producto que vende ${d.oferta}; sin eso la compra directa entrega el informe vacío`);
  const slugOferta = /SLUG_INFORME|"planilla-alquileres"/.exec(oferta.match(/<ComprarDesdeResultado[\s\S]*?producto=\{?([^}\s]+)/)?.[1] ?? "");
  ok(slugOferta !== null, `${d.oferta}: el producto de ComprarDesdeResultado no es el que guarda la calculadora`);
}

// Venden el informe de indemnización desde otra calculadora, que no guarda esos datos: van a la landing.
for (const f of [
  "src/components/informe-indemnizacion/OfertaDesempleo.tsx",
  "src/components/informe-indemnizacion/OfertaRenuncia.tsx",
  "src/components/informe-indemnizacion/OfertaDelegadoGremial.tsx",
]) {
  ok(!leer(f).includes("ComprarDesdeResultado"), `${f}: su calculadora no guarda los datos del informe de indemnización; tiene que ir a la landing`);
}

if (fallas) {
  console.error(`check_comprar_resultado: ${fallas} falla(s)`);
  process.exit(1);
}
console.log("✓ check_comprar_resultado: compra directa sólo donde la calculadora guarda los datos");
