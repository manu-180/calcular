// Revisión de abogados laboralistas (src/lib/abogados). Correr con: npx tsx scripts/check_abogados.ts
//
//   1. Provincias y tipos de caso del código = los que acepta la base (CHECK de la migración).
//   2. El precio es fijo: nunca depende de la cantidad de pedidos (art. 17 del Código de Ética del CPACF).
//   3. La referencia de MercadoPago ida y vuelta, y que una de planilla no se tome por cobro de estudio.
//   4. WhatsApp argentino a formato internacional en los casos de siempre.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PRECIO_MENSUAL,
  PRECIO_PRIMER_MES,
  PROVINCIAS,
  TIPOS_CASO,
  TEXTO_CONSENTIMIENTO,
  leerReferencia,
  precioEsperado,
  referenciaCobro,
  soloDigitos,
  whatsappInternacional,
} from "../src/lib/abogados/catalogo";

let fallas = 0;
const ok = (cond: boolean, msg: string) => {
  if (!cond) {
    fallas++;
    console.error("✗", msg);
  }
};

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sql = readFileSync(path.join(raiz, "supabase/migrations/20261201180000_ca_abogados.sql"), "utf8");

ok(PROVINCIAS.length === 24, "son 24 jurisdicciones");
ok(new Set(PROVINCIAS.map((p) => p.slug)).size === 24, "slugs de provincia únicos");
for (const p of PROVINCIAS) ok(/^[a-z-]{3,40}$/.test(p.slug), `slug ${p.slug} pasa el CHECK de la base`);
const tiposSql = /tipo_caso in \(([^)]+)\)/.exec(sql)?.[1].match(/'([a-z-]+)'/g)?.map((x) => x.slice(1, -1)) ?? [];
ok(JSON.stringify([...tiposSql].sort()) === JSON.stringify(TIPOS_CASO.map((t) => t.slug).sort()), "tipos de caso = CHECK de la base");

ok(PRECIO_PRIMER_MES < PRECIO_MENSUAL.b && PRECIO_MENSUAL.b < PRECIO_MENSUAL.a, "primer mes < resto < zona A");
ok(precioEsperado(PRECIO_PRIMER_MES) && precioEsperado(PRECIO_MENSUAL.a) && !precioEsperado(1), "precios válidos");

const id = "0b6f6b1e-3c1a-4c55-9d7b-1f2e3d4c5b6a";
ok(JSON.stringify(leerReferencia(referenciaCobro(id, 35000))) === JSON.stringify({ estudioId: id, precio: 35000 }), "referencia ida y vuelta");
ok(leerReferencia(`planilla-comercio:${id}`) === null, "una planilla no es cobro de estudio");
ok(leerReferencia(undefined) === null, "sin referencia");

ok(soloDigitos("11 2345-6789", 10) === "1123456789", "dígitos");
ok(soloDigitos("123", 10) === null, "WhatsApp corto");
ok(whatsappInternacional("1123456789") === "5491123456789", "AMBA");
ok(whatsappInternacional("01115 23456789".replace(/\D/g, "")) === "5491123456789", "con 0 y 15");
ok(whatsappInternacional("3514567890") === "5493514567890", "Córdoba");
ok(whatsappInternacional("5491123456789") === "5491123456789", "ya internacional");

ok(/estudio/.test(TEXTO_CONSENTIMIENTO) && /WhatsApp/.test(TEXTO_CONSENTIMIENTO), "el consentimiento dice qué se comparte y con quién");

if (fallas) {
  console.error(`check_abogados: ${fallas} falla(s)`);
  process.exit(1);
}
console.log("✓ check_abogados");
