// El día que se mergea una rama con datos cargados a mano, antes de mergear:
//   git fetch origin main && node scripts/fechar_carga.mjs 2026-12-29
// `cargadoEl` es el día en que cambió el sitio, no el día en que se escribió el dato. Si la rama esperó unos días y
// queda la fecha vieja, el resumen del lunes no cuenta nunca esa novedad (mira los últimos siete días) y a quien
// compró la planilla en el medio no le llega el aviso de que bajó la escala equivocada.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const dia = process.argv[2] ?? "";
if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || Number.isNaN(Date.parse(dia))) {
  console.error("Uso: node scripts/fechar_carga.mjs AAAA-MM-DD (el día del merge)");
  process.exit(2);
}
const haceUnMes = new Date(Date.parse(dia) - 30 * 86_400_000).toISOString().slice(0, 10);
const larga = (iso) => new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

const publicado = execFileSync("git", ["show", "origin/main:src/data/novedades.ts"], { encoding: "utf8", maxBuffer: 1e8 });
const enMain = new Set([...publicado.matchAll(/"id": "([^"]+)"/g)].map((m) => m[1]));

function cambiar(archivo, hacer) {
  const antes = readFileSync(archivo, "utf8");
  const despues = hacer(antes);
  if (despues !== antes) writeFileSync(archivo, despues);
}

const viejas = new Map();
cambiar("src/data/novedades.ts", (texto) =>
  texto.replace(/\{\r?\n {4}"id": "([^"]+)",\r?\n {4}"serie": "([^"]+)",[\s\S]*?\r?\n {2}\}/g, (entrada, id, serie) => {
    const cargada = /"cargadoEl": "([^"]+)"/.exec(entrada)?.[1];
    if (enMain.has(id) || !cargada || cargada < haceUnMes || cargada === dia) return entrada;
    if (cargada > dia) throw new Error(`${id} se cargó el ${cargada}, después del ${dia}`);
    viejas.set(serie, [...(viejas.get(serie) ?? []), cargada]);
    console.log(`${id}: ${cargada} → ${dia}`);
    return entrada.replace(`"cargadoEl": "${cargada}"`, `"cargadoEl": "${dia}"`);
  }),
);
for (const serie of ["comercio", "uocra", "camioneros"])
  for (const vieja of viejas.get(serie) ?? [])
    cambiar(`src/data/convenios/${serie}.ts`, (texto) =>
      texto
        .replaceAll(`cargadoISO: "${vieja}"`, `cargadoISO: "${dia}"`)
        .replaceAll(`Corregimos esta escala el ${larga(vieja)}`, `Corregimos esta escala el ${larga(dia)}`),
    );
if (viejas.size === 0) console.log("Nada para fechar: todas las novedades ya están en main o tienen esa fecha.");
