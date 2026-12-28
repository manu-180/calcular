// Los scripts/check_*.ts en una PC lenta, para cuando el CI no puede correr:
//
//   node scripts/check_local.mjs [--planillas] [--a-la-vez=3] [--hoy=2027-01-10,2027-02-15] [filtro]
//
// tsx abre de a uno los ~14.000 archivos de src/paises y un control que los usa pasa de la hora. Acá esbuild arma cada
// control en un solo archivo y los lee una vez para todos.
//
// --planillas las regenera antes de cada pasada, como el CI: sin eso fallan los controles que las comparan con los datos.
// Escribe en private/, que está en git: va en un worktree aparte.

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const RAIZ = path.resolve(import.meta.dirname, "..");
// Dentro de node_modules: git lo ignora y desde ahí se resuelven los paquetes.
const SALIDA = path.join(RAIZ, "node_modules", ".cache", "check-local");
// De a 40: cada control que usa los países pesa unos 50 MB armado y todos juntos no entran en memoria.
const POR_TANDA = 40;
const GENERADOR = "gen_planilla_todas.ts";

const opcion = (nombre) => process.argv.find((a) => a.startsWith(`--${nombre}=`))?.split("=")[1];
const aLaVez = Math.max(1, Number(opcion("a-la-vez")) || 3);
const fechas = opcion("hoy")?.split(",") ?? [null];
const conPlanillas = process.argv.includes("--planillas");
const filtro = new RegExp(process.argv.slice(2).find((a) => !a.startsWith("--")) ?? ".");

for (const f of fechas) {
  if (f !== null && !/^20\d{2}-[01]\d-[0-3]\d$/.test(f)) {
    console.error(`La fecha va como AAAA-MM-DD: ${f}`);
    process.exit(2);
  }
}

const checks = fs
  .readdirSync(path.join(RAIZ, "scripts"))
  .filter((f) => /^check_.*\.ts$/.test(f) && filtro.test(f))
  .sort();
const programas = conPlanillas ? [GENERADOR, ...checks] : checks;
const entradas = new Set(programas.map((c) => path.join(RAIZ, "scripts", c)));
const leidos = new Map();

// Dos cargas que recién se resuelven al correr (paises_comun.ts y check_panel_*.ts): Node solo no abre un .ts suelto y con
// tsx encima se cuelga, así que esos archivos van adentro.
const ABREN_PAISES = [
  "import(pathToFileURL(archivo).href)",
  'import(`../src/paises/${archivo.replace(/\\\\/g, "/").split("/src/paises/")[1].replace(/\\.ts$/, "")}.ts`)',
];
const ABREN_PANEL = [/\breq\(path\.join\(raiz, "(src\/[^"]+\.ts)"\)\)/g, 'require("../$1")'];

const comoSueltos = {
  name: "como-sueltos",
  setup(b) {
    b.onLoad({ filter: /\.(ts|tsx|mjs|cjs|js)$/ }, ({ path: archivo }) => {
      if (/[\\/]node_modules[\\/]/.test(archivo)) return undefined;
      let texto = leidos.get(archivo);
      if (texto === undefined) {
        // De a uno: Windows corta en unos 8.000 abiertos y esbuild pide los 14.000 de src/paises de una vez.
        texto = fs.readFileSync(archivo, "utf8");
        leidos.set(archivo, texto);
      }
      const extension = path.extname(archivo).slice(1);
      const loader = extension === "tsx" || extension === "ts" ? extension : "js";
      // Cada archivo cree que sigue en su lugar, y un generador importado no arranca solo.
      const contents = texto
        .replace(/import\.meta\.url/g, JSON.stringify(pathToFileURL(archivo).href))
        .replace(/import\.meta\.dirname|\b__dirname\b/g, JSON.stringify(path.dirname(archivo)))
        .replace(/import\.meta\.filename|\b__filename\b/g, JSON.stringify(archivo))
        .replace(/require\.main\s*===\s*module/g, entradas.has(archivo) ? "true" : "false")
        .replace(...ABREN_PAISES)
        .replace(...ABREN_PANEL);
      return { contents, loader };
    });
  },
};

async function armar() {
  fs.rmSync(SALIDA, { recursive: true, force: true });
  for (let i = 0; i < programas.length; i += POR_TANDA) {
    const desde = Date.now();
    await build({
      entryPoints: programas.slice(i, i + POR_TANDA).map((c) => path.join(RAIZ, "scripts", c)),
      outdir: SALIDA,
      outExtension: { ".js": ".cjs" },
      absWorkingDir: RAIZ,
      bundle: true,
      platform: "node",
      format: "cjs",
      target: "node22",
      packages: "external",
      jsx: "automatic",
      loader: { ".css": "empty" },
      legalComments: "none",
      logLevel: "error",
      plugins: [comoSueltos],
    });
    console.log(`armados ${Math.min(i + POR_TANDA, programas.length)}/${programas.length} (${segundos(desde)})`);
  }
}

const segundos = (desde) => `${Math.round((Date.now() - desde) / 1000)} s`;

function correr(programa, fecha) {
  const env = { ...process.env, TSX_DISABLE_CACHE: "1" };
  if (fecha) Object.assign(env, { CALCULAR_HOY: fecha, PAISES_TOLERANTE: "1" });
  return new Promise((listo) => {
    const desde = Date.now();
    const hijo = spawn(process.execPath, [path.join(SALIDA, programa.replace(/\.ts$/, ".cjs"))], { cwd: RAIZ, env });
    let salida = "";
    hijo.stdout.on("data", (d) => (salida += d));
    hijo.stderr.on("data", (d) => (salida += d));
    hijo.on("close", (codigo) => {
      const ok = codigo === 0;
      console.log(`${ok ? "OK   " : "FALLA"} ${programa} ${segundos(desde)}`);
      if (!ok) console.log(salida.trim().split("\n").slice(-25).join("\n"));
      listo(ok);
    });
  });
}

async function pasada(fecha) {
  if (conPlanillas && !(await correr(GENERADOR, fecha))) return false;
  const cola = [...checks];
  const fallaron = [];
  await Promise.all(
    Array.from({ length: aLaVez }, async () => {
      for (let check = cola.shift(); check; check = cola.shift()) {
        if (!(await correr(check, fecha))) fallaron.push(check);
      }
    }),
  );
  console.log(`\n${fecha ?? "Hoy"}: ${checks.length - fallaron.length} de ${checks.length} en verde.`);
  if (fallaron.length) console.log(`Fallaron: ${fallaron.join(", ")}`);
  return fallaron.length === 0;
}

if (!checks.length) {
  console.error("Ningún control coincide con el filtro.");
  process.exit(2);
}
await armar();
let verde = true;
for (const fecha of fechas) verde = (await pasada(fecha)) && verde;
process.exitCode = verde ? 0 : 1;
