import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { comparar, enlaceOficial, exigirOficial, fueraDeLugar, mesesCambiados } from "./controles.mjs";

const REPO = "manu-180/calcular";
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.GREMIOS_BASE ?? path.join(process.env.USERPROFILE ?? "", ".calcular-gremios");
const ARBOL = process.env.GREMIOS_ARBOL ?? process.cwd();
const PUBLICAR = process.argv.includes("--publicar");
const ENSAYO = process.argv.includes("--ensayo");
const INSTALADO = path.join(process.env.USERPROFILE ?? "", ".local/bin/claude.exe");
const CLAUDE = process.env.GREMIOS_CLAUDE ?? (existsSync(INSTALADO) ? INSTALADO : "claude");
const MODELO = "opus";
const CURL = path.join(process.env.SystemRoot ?? "C:/Windows", "System32/curl.exe");
const INTENTOS = 2;
const MUPDF = "1.28.6";
const RAMA_DE = {
  comercio: "CCT 130/75, rama general, jornada completa",
  uocra: "CCT 76/75 (zonas A, B, C y C-Austral, que es Tierra del Fuego/Austral; sereno en valor mensual) y CCT 577/10",
  camioneros: "CCT 40/89, básicos mensuales de la escala general",
};

mkdirSync(BASE, { recursive: true });
const hoy = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const anotar = (t) => {
  const linea = `[${new Date().toISOString()}] ${t}`;
  console.log(linea);
  appendFileSync(path.join(BASE, "cargar.log"), `${linea}\n`);
};
const dormir = (s) => new Promise((r) => setTimeout(r, s * 1000));

// Corrida desde otra sesión de Claude, el hijo hereda variables que lo dejan sin login.
const limpio = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC)/.test(k) || k === "CLAUDE_CODE_OAUTH_TOKEN"));
// En Windows la caché de tsx agota los archivos abiertos en todo control que lee los países (ver check-all.ts).
limpio.TSX_DISABLE_CACHE = "1";
let env = limpio;
const correr = (cmd, args, mas = {}) => execFileSync(cmd, args, { cwd: ARBOL, env, encoding: "utf8", maxBuffer: 1e8, windowsHide: true, ...mas });
const git = (...a) => correr("git", a).trim();
const gh = (...a) => correr("gh", a).trim();
const tsx = (...a) => correr(process.execPath, [path.join(ARBOL, "node_modules/tsx/dist/cli.mjs"), ...a], { env: limpio });
const escalas = () => JSON.parse(tsx("scripts/gremios/escalas.ts"));

function claude(pedido, args, cwd) {
  const r = spawnSync(CLAUDE, ["-p", "--model", MODELO, "--output-format", "json", "--setting-sources", "", "--strict-mcp-config", "--no-session-persistence", ...args], {
    cwd, env: limpio, input: pedido, encoding: "utf8", maxBuffer: 1e8, timeout: 45 * 60_000, windowsHide: true, shell: CLAUDE.endsWith(".cmd"),
  });
  let salida;
  try {
    salida = JSON.parse(r.stdout);
  } catch {
    throw new Error(`Claude no contestó (${r.error?.message ?? r.status}): ${`${r.stdout}${r.stderr}`.slice(0, 300)}`);
  }
  if (r.status !== 0 || salida.is_error) throw new Error(`Claude falló: ${String(salida.result).slice(0, 300)}`);
  return salida;
}

async function paginas(pdf, carpeta) {
  const lib = path.join(BASE, "mupdf");
  const entrada = path.join(lib, "node_modules/mupdf/dist/mupdf.js");
  if (!existsSync(entrada)) {
    mkdirSync(lib, { recursive: true });
    correr("npm", ["install", "--prefix", lib, "--no-audit", "--no-fund", "--ignore-scripts", `mupdf@${MUPDF}`], { cwd: lib, shell: true });
  }
  const mupdf = await import(pathToFileURL(entrada).href);
  const nombre = path.basename(pdf, ".pdf");
  const doc = mupdf.Document.openDocument(readFileSync(pdf), "application/pdf");
  const total = doc.countPages();
  if (total > 60) throw new Error(`${nombre}: ${total} páginas, no parece una circular`);
  let texto = "";
  for (let i = 0; i < total; i++) {
    const pagina = doc.loadPage(i);
    const [x0, y0, x1, y1] = pagina.getBounds();
    const escala = 1900 / Math.max(x1 - x0, y1 - y0);
    const px = pagina.toPixmap(mupdf.Matrix.scale(escala, escala), mupdf.ColorSpace.DeviceRGB, false, true);
    writeFileSync(path.join(carpeta, `${nombre}-p${String(i + 1).padStart(2, "0")}.png`), px.asPNG());
    texto += `\n--- página ${i + 1} ---\n${pagina.toStructuredText().asText()}`;
  }
  writeFileSync(path.join(carpeta, `${nombre}.txt`), texto);
  return total;
}

async function bajar(nuestras, carpeta) {
  rmSync(carpeta, { recursive: true, force: true });
  mkdirSync(carpeta, { recursive: true });
  for (const [i, [nombre, url]] of nuestras.entries()) {
    const destino = path.join(carpeta, `${i + 1}-${nombre.replace(/[^\w.-]/g, "_")}`);
    // El curl de Windows, no el de Git: completa solo la cadena de certificados que CAMARCO sirve cortada.
    const llego = correr(CURL, ["-w", "%{url_effective}", "-sSfL", "--proto", "=https", "--proto-redir", "=https", "--max-time", "90", "--max-filesize", "40000000", "-A", "Mozilla/5.0", "-o", destino, "--url", enlaceOficial(url)]);
    exigirOficial(llego.trim());
    if (readFileSync(destino).subarray(0, 5).toString("latin1") !== "%PDF-") throw new Error(`${nombre} no es un PDF`);
    anotar(`${nombre}: ${await paginas(destino, carpeta)} páginas`);
  }
}

const ESQUEMA = {
  type: "object", additionalProperties: false, required: ["meses"],
  properties: { meses: { type: "array", items: {
    type: "object", additionalProperties: false, required: ["id", "celdas"],
    properties: {
      id: { type: "string", pattern: "^(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)-20\\d\\d$" },
      celdas: { type: "array", items: { type: "object", additionalProperties: false, required: ["clave", "valor"], properties: { clave: { type: "string" }, valor: { type: "number" } } } },
    } } } },
};

// Corre en la carpeta de los PDF y sólo con Read: no puede mirar lo que cargó la primera lectura.
export function segundaLectura(gremio, claves, carpeta) {
  const pedido = `${readFileSync(path.join(AQUI, "LEER.md"), "utf8")}\nCarpeta de PDF: ${carpeta}\nArchivos: ${readdirSync(carpeta).join(", ")}\nNuestra rama: ${RAMA_DE[gremio]}\nClaves:\n${claves.join("\n")}\n`;
  const r = claude(pedido, ["--tools", "Read", "--json-schema", JSON.stringify(ESQUEMA)], carpeta);
  return r.structured_output ?? JSON.parse(r.result);
}

// Sin permiso general de lectura: fuera del worktree y de los PDF, `-p` rechaza el pedido. Un PDF con instrucciones
// escondidas no puede hacer que se copie un archivo de la PC a un PR público.
const EDITABLES = ["src/data/convenios/*.ts", "src/data/novedades.ts", "scripts/vigia/circulares-gremios.ts", "scripts/check_escalas_vigentes.ts", "scripts/check_convenios.ts", "scripts/check_camioneros.ts", "docs/research/*.md"].map((a) => `Edit(${a})`).join(",");

async function revisarCambios() {
  const archivos = cambiados();
  const afuera = fueraDeLugar(archivos);
  if (afuera.length) throw new Error(`tocó archivos que no debía: ${afuera.join(", ")}`);
  // Recién acá: typescript sale del node_modules que instala preparar().
  const { codigoNuevo } = await import("./codigo.mjs");
  for (const a of archivos.filter((x) => x.endsWith(".ts"))) {
    const raro = codigoNuevo(git("show", `HEAD:${a}`), readFileSync(path.join(ARBOL, a), "utf8"));
    if (raro.length) throw new Error(`${a}: agregó código que no es un dato: ${raro.join(" · ").slice(0, 300)}`);
  }
}

function primeraLectura(gremio, nombres, carpeta, fallas) {
  const pedido = `${readFileSync(path.join(AQUI, "CARGAR.md"), "utf8")}\nHoy: ${hoy()}\nGremio: ${gremio} (${RAMA_DE[gremio]})\nCarpeta de PDF: ${carpeta}\nPDF nuevos: ${nombres.join(", ")}\n${fallas ? `\nYa hay una carga hecha en el repo y estos controles fallan. Volvé a los PDF y corregí lo que esté mal:\n${fallas}\n` : ""}`;
  return claude(pedido, ["--tools", "Read,Edit,Write,Glob,Grep", "--allowedTools", EDITABLES, "--add-dir", carpeta], ARBOL).result;
}

function cambiados() {
  git("add", "-A", "--intent-to-add");
  return git("-c", "core.quotepath=off", "diff", "--name-only", "HEAD").split("\n").filter(Boolean);
}

function controles() {
  const fallas = [];
  const probar = (nombre, args) => {
    const una = () => spawnSync(process.execPath, args, { cwd: ARBOL, env: limpio, encoding: "utf8", maxBuffer: 1e8, windowsHide: true });
    let r = una();
    // Con la PC cargada un control puede morir sin decir nada: una falla de verdad se repite.
    if (r.status !== 0) r = una();
    if (r.status === 0) return;
    const lineas = `${r.stdout}${r.stderr}`.trim().split("\n");
    const claves = lineas.filter((l) => /FAIL|error|Error|❌/.test(l)).slice(0, 15);
    fallas.push(`${nombre} (salida ${r.status ?? r.signal}):\n${(claves.length ? claves : lineas.slice(-5)).join("\n")}`);
  };
  probar("tipos", ["node_modules/typescript/bin/tsc", "--noEmit"]);
  for (const c of ["escalas_vigentes", "convenios", "camioneros", "paritarias", "suscripcion", "archivo_mensual"])
    probar(`check_${c}`, ["node_modules/tsx/dist/cli.mjs", `scripts/check_${c}.ts`]);
  return fallas;
}

async function esperarCi(pr, sha) {
  for (const desde = Date.now(); Date.now() - desde < 75 * 60_000; await dormir(60)) {
    const v = JSON.parse(gh("pr", "view", pr, "-R", REPO, "--json", "headRefOid,mergeable,statusCheckRollup"));
    if (v.headRefOid !== sha) return "la rama cambió";
    if (v.mergeable === "CONFLICTING") return "conflicto con main";
    const estado = Object.fromEntries(v.statusCheckRollup.map((c) => [c.name ?? c.context, c.conclusion || c.status || c.state]));
    if (Object.values(estado).some((e) => /FAILURE|CANCELLED|TIMED_OUT|ERROR/.test(e))) return "CI en rojo";
    if (estado.checks === "SUCCESS" && estado.build === "SUCCESS") return "";
  }
  return "el CI no terminó en 75 minutos";
}

async function cargar(r) {
  const nombres = r.nuestras.map(([n]) => n).sort();
  const clave = `${r.clave}-${createHash("sha256").update(nombres.join("|")).digest("hex").slice(0, 8)}`;
  const rama = `gremios/${clave}`;
  const marca = path.join(BASE, `${clave}.json`);
  const previo = existsSync(marca) ? JSON.parse(readFileSync(marca, "utf8")) : { intentos: 0 };
  if (previo.pr || previo.intentos >= INTENTOS) return anotar(`${clave}: ${previo.pr ? `ya tiene PR ${previo.pr}` : `${INTENTOS} intentos sin éxito, queda para una persona`}`);
  const guardar = (mas) => writeFileSync(marca, JSON.stringify(Object.assign(previo, mas), null, 1));

  anotar(`${clave}: ${nombres.join(", ")}`);
  const carpeta = path.join(BASE, "pdf", clave);
  await bajar(r.nuestras, carpeta);
  const sesion = spawnSync(CLAUDE, ["auth", "status"], { env: limpio, encoding: "utf8", windowsHide: true, shell: CLAUDE.endsWith(".cmd") });
  if (!/"loggedIn": true/.test(sesion.stdout ?? "")) throw new Error("Claude no tiene la sesión iniciada en esta PC: abrir una terminal, correr claude y entrar con /login");
  // Recién acá: ni un sitio caído ni la sesión vencida gastan un intento.
  guardar({ intentos: previo.intentos + 1, pdf: nombres });

  const antes = escalas()[r.clave];
  const claves = Object.keys(antes[Object.keys(antes).at(-1)]);
  const lectura = segundaLectura(r.clave, claves, carpeta);
  writeFileSync(path.join(BASE, `${clave}-lectura.json`), JSON.stringify(lectura, null, 1));

  let resumen = "";
  let problemas = [];
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    resumen = primeraLectura(r.clave, nombres, carpeta, problemas.join("\n"));
    await revisarCambios();
    if (!cambiados().length) throw new Error(`no cargó nada: ${resumen.slice(0, 300)}`);
    problemas = controles();
    try {
      // Sin los valores de la segunda lectura: con ellos, corregir sería copiarlos.
      problemas.push(...comparar({ antes, despues: escalas()[r.clave], lectura }).map((p) => p.replace(/, segunda lectura .*/, ", la segunda lectura da otro número")));
    } catch (e) {
      problemas.push(`las escalas no se pueden leer: ${String(e.message).slice(0, 300)}`);
    }
    if (!problemas.length) break;
    anotar(`${clave}: vuelta ${vuelta + 1} con ${problemas.length} problema(s): ${problemas.join(" · ").slice(0, 600)}`);
  }

  const meses = mesesCambiados(antes, escalas()[r.clave]);
  anotar(`${clave}: meses ${meses.join(", ") || "sin cambios"}; ${problemas.length ? "NO coincide" : "las dos lecturas coinciden"}`);
  // Se arman para saber que salen bien con la escala nueva; no van en el PR, porque cada build las regenera.
  tsx("scripts/gen_planilla_todas.ts");
  git("restore", "--", "private");
  await revisarCambios();
  if (ENSAYO) return anotar(`${clave}: ensayo, ${cambiados().length} archivos listos para el PR`);
  git("switch", "-q", "-C", rama);
  git("add", "-A");
  const titulo = `${problemas.length ? "Revisar a mano: " : ""}acuerdo de ${r.clave}${meses.length ? ` (${meses[0]} a ${meses.at(-1)})` : ", sin escala nueva"}`;
  git("commit", "-q", "-m", `${titulo}\n\nCargado por scripts/gremios desde los PDF del gremio.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`);
  git("push", "-q", "--set-upstream", "origin", rama);
  const cuerpo = [`PDF: ${r.nuestras.map(([, u]) => enlaceOficial(u)).join(" · ")}`, "", problemas.length ? `**No se publica solo:**\n${problemas.map((p) => `- ${p}`).join("\n")}` : "Dos lecturas independientes de los PDF coinciden celda por celda.", "", "🤖 Generated with [Claude Code](https://claude.com/claude-code)"].join("\n");
  const pr = gh("pr", "create", "-R", REPO, "--base", "main", "--head", rama, "--title", titulo, "--body", cuerpo).split("/").pop();
  guardar({ pr });
  anotar(`${clave}: PR ${pr}`);
  if (problemas.length || !PUBLICAR) return;

  const sha = git("rev-parse", "HEAD");
  const freno = await esperarCi(pr, sha);
  if (freno) return anotar(`${clave}: no se publica, ${freno}`);
  gh("pr", "merge", pr, "-R", REPO, "--merge", "--match-head-commit", sha);
  anotar(`${clave}: publicado con el PR ${pr}`);
}

function preparar() {
  git("fetch", "-q", "origin", "main");
  git("checkout", "-q", "--detach", "-f", "origin/main");
  git("clean", "-fdq");
  const lock = createHash("sha256").update(readFileSync(path.join(ARBOL, "package-lock.json"))).digest("hex");
  const marca = path.join(BASE, "lock.hash");
  const sano = existsSync(path.join(ARBOL, "node_modules/tsx/dist/cli.mjs")) && existsSync(path.join(ARBOL, "node_modules/typescript/bin/tsc"));
  if (sano && existsSync(marca) && readFileSync(marca, "utf8") === lock) return;
  anotar("npm ci");
  correr("npm", ["ci", "--no-audit", "--no-fund", "--loglevel=error"], { shell: true });
  writeFileSync(marca, lock);
}

async function main() {
  const candado = path.join(BASE, "corriendo.pid");
  if (existsSync(candado)) {
    try {
      process.kill(Number(readFileSync(candado, "utf8")), 0);
      return anotar("ya hay una corrida en marcha");
    } catch {
      rmSync(candado, { force: true });
    }
  }
  writeFileSync(candado, String(process.pid));
  try {
    env = { ...limpio, GH_TOKEN: correr("gh", ["auth", "token", "-u", "manu-180"]).trim() };
    if (!ENSAYO) preparar();
    const resultados = JSON.parse(tsx("scripts/gremios/escalas.ts", "rastrear"));
    for (const r of resultados) if (r.estado === "sin-lectura") anotar(`${r.gremio}: el sitio no se pudo leer (${r.causa})`);
    const nuevas = resultados.filter((r) => r.estado === "hay-nuevas");
    if (!nuevas.length) return anotar("sin acuerdos nuevos");
    for (const r of nuevas) {
      try {
        if (!ENSAYO) preparar();
        await cargar(r);
      } catch (e) {
        anotar(`${r.gremio}: ERROR ${String(e.message).slice(0, 500)}`);
        process.exitCode = 1;
      }
    }
  } finally {
    rmSync(candado, { force: true });
  }
}

export { bajar };
if (process.argv[1] && path.basename(process.argv[1]) === "cargar.mjs") await main();
