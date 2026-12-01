// Gate del Plan Contadores y la API de escalas: npx tsx scripts/check_contadores.ts
// - Toda combinación convenio × categoría × mes (× zona × rama) devuelve una escala con número > 0.
// - El contrato OpenAPI documenta exactamente las rutas de src/app/api/v1 y los topes de planes.ts.
// - La respuesta real tiene los campos que dice el contrato.

import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { CONVENIOS, escala } from "../src/lib/contadores/escalas";
import { CAMPOS_ESCALA, OPENAPI } from "../src/lib/contadores/openapi";
import { PLANES } from "../src/lib/contadores/planes";

const fallas: string[] = [];
let combinaciones = 0;

for (const c of CONVENIOS) {
  for (const mes of c.meses) {
    for (const cat of c.categorias) {
      for (const zona of c.zonas?.map((z) => z.id) ?? [null]) {
        for (const rama of c.ramas?.map((r) => r.id) ?? [null]) {
          combinaciones++;
          const r = escala({ convenio: c.id, categoria: cat.id, mes, zona, rama }, "2099-12");
          if (!r.ok) {
            fallas.push(`${c.id}/${cat.id}/${mes}/${zona}/${rama}: ${r.error}`);
            continue;
          }
          const e = r.escala;
          if (!(e.basico > 0)) fallas.push(`${c.id}/${cat.id}/${mes}/${zona}/${rama}: básico ${e.basico}`);
          if (!e.fuentes.length || !e.fuentes.every((f) => f.url.startsWith("https://"))) fallas.push(`${c.id}/${mes}: sin fuente https`);
          const faltan = CAMPOS_ESCALA.filter((k) => !(k in e));
          const sobran = Object.keys(e).filter((k) => !(CAMPOS_ESCALA as readonly string[]).includes(k));
          if (faltan.length || sobran.length) fallas.push(`campos de Escala ≠ contrato: faltan ${faltan} sobran ${sobran}`);
        }
      }
    }
  }
}

const malos = [
  { convenio: "nada", categoria: "x" },
  { convenio: "comercio", categoria: "x" },
  { convenio: "comercio", categoria: "vendedor-a", mes: "2020-01" },
  { convenio: "comercio", categoria: "vendedor-a", mes: "nov" },
  { convenio: "uocra", categoria: "oficial", zona: "z" },
];
for (const m of malos) if (escala(m, "2026-12").ok) fallas.push(`debería rechazar ${JSON.stringify(m)}`);

function rutas(dir: string, base = ""): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) out.push(...rutas(p, `${base}/${n}`));
    else if (n === "route.ts") out.push(`/api/v1${base}`);
  }
  return out;
}
const reales = rutas(path.join(__dirname, "../src/app/api/v1")).filter((r) => r !== "/api/v1/openapi.json").sort();
const documentadas = Object.keys(OPENAPI.paths).sort();
if (JSON.stringify(reales) !== JSON.stringify(documentadas)) fallas.push(`rutas ${reales} ≠ contrato ${documentadas}`);
for (const p of OPENAPI["x-planes"]) {
  const real = PLANES[p.plan];
  if (real.pedidosApi !== p.consultas_por_mes || real.precio !== p.precio_ars_mes) fallas.push(`plan ${p.plan} ≠ contrato`);
}

if (fallas.length) {
  console.error(`check_contadores: ${fallas.length} fallas\n${fallas.slice(0, 30).join("\n")}`);
  process.exit(1);
}
console.log(`check_contadores: ok (${combinaciones} escalas, ${reales.length} rutas documentadas)`);
