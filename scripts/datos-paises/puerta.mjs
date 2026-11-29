// Puerta global de datos-paises: aplica los parches de todos los mercados y corre check-all una sola
// vez. Si sale rojo, parte la lista en mitades hasta aislar los mercados que lo rompen (log2 corridas
// en vez de una por mercado). Si check-all ya sale rojo sin ningún parche, no aprueba nada: el
// problema está en main y no en los datos nuevos.
// Uso: node scripts/datos-paises/puerta.mjs <dir-publicar> <dir-salida>
//   <dir-publicar>/<m>/cambios.patch (+ commit.txt) → <dir-salida>/<m>/... sólo de los aprobados,
//   y <dir-salida>/rechazados.txt con un mercado por línea.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const [entrada, salida] = process.argv.slice(2);
if (!entrada || !salida) {
  console.error("Uso: node scripts/datos-paises/puerta.mjs <dir-publicar> <dir-salida>");
  process.exit(1);
}

// Antes de aplicar nada (check-all ejecuta código del repo): cada parche sólo puede tocar
// src/paises/<m>/series.json de su mercado, igual que lo exige publicar.
const mercados = (existsSync(entrada) ? readdirSync(entrada) : [])
  .filter((m) => /^[a-z]{2,6}$/.test(m) && existsSync(path.join(entrada, m, "cambios.patch")))
  .filter((m) => {
    const r = spawnSync("node", ["scripts/datos-paises/validar-parche.mjs", m, path.join(entrada, m, "cambios.patch")], { stdio: "inherit" });
    if (r.status !== 0) console.log(`::error::El parche de ${m} toca algo que no es src/paises/${m}/series.json: rechazado.`);
    return r.status === 0;
  })
  .sort();
mkdirSync(salida, { recursive: true });

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" });
}

function limpiar() {
  git("checkout", "-q", "--", ".");
  git("clean", "-qfdx", "-e", "node_modules");
}

function verde(lista) {
  limpiar();
  for (const m of lista) {
    const p = path.join(entrada, m, "cambios.patch");
    try {
      git("apply", p);
    } catch {
      console.log(`   ${m}: el parche no aplica junto a los demás`);
      return false;
    }
  }
  spawnSync("npx", ["tsx", "scripts/gen_planilla_todas.ts"], { stdio: "inherit", shell: process.platform === "win32" });
  const r = spawnSync("npx", ["tsx", "scripts/check-all.ts"], { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", shell: process.platform === "win32", timeout: 2_400_000 });
  const ok = r.status === 0;
  console.log(`check-all con [${lista.join(" ") || "ningún parche"}]: ${ok ? "verde" : "ROJO"}`);
  if (!ok) console.log((r.stdout + r.stderr).split("\n").filter((l) => /❌|FAIL|Error/.test(l)).slice(0, 15).join("\n"));
  return ok;
}

function aislar(lista) {
  if (lista.length === 0) return { si: [], no: [] };
  if (verde(lista)) return { si: lista, no: [] };
  if (lista.length === 1) return { si: [], no: lista };
  const mitad = Math.ceil(lista.length / 2);
  const a = aislar(lista.slice(0, mitad));
  const b = aislar(lista.slice(mitad));
  // Dos mitades verdes por separado pueden chocar juntas: se confirma la unión.
  const si = [...a.si, ...b.si];
  if (a.si.length && b.si.length && !verde(si)) return { si: a.si, no: [...a.no, ...b.si, ...b.no] };
  return { si, no: [...a.no, ...b.no] };
}

let aprobados = [];
let rechazados = [];
if (mercados.length) {
  if (verde(mercados)) aprobados = mercados;
  else if (!verde([])) {
    console.log("::warning::check-all sale rojo en main sin datos nuevos: no se publica nada.");
    rechazados = mercados;
  } else {
    ({ si: aprobados, no: rechazados } = aislar(mercados));
  }
}
limpiar();

for (const m of aprobados) cpSync(path.join(entrada, m), path.join(salida, m), { recursive: true });
writeFileSync(path.join(salida, "rechazados.txt"), rechazados.join("\n"));
console.log(`Aprobados: ${aprobados.join(" ") || "ninguno"} · rechazados por check-all: ${rechazados.join(" ") || "ninguno"}`);
