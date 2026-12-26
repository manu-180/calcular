// Sirve acá el sitio que armó el CI, para mirarlo en el navegador sin build local ni vista previa paga:
//
//   gh workflow run ci.yml --ref <rama> -f sitio=true
//   node scripts/ver_sitio.mjs <id de la corrida> [puerto]
//
// calcular.ar queda en el puerto (3200) y calcularya.com en el siguiente. Conviene en un worktree parado en
// el mismo commit: pisa .next.

import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";

const [corrida, puertoTexto = "3200"] = process.argv.slice(2);
const puerto = Number(puertoTexto);
const MARCA = path.join(".next", "del-ci.txt");

const bajada = existsSync(MARCA) ? readFileSync(MARCA, "utf8").trim() : "";
if (corrida && corrida !== bajada) {
  if (existsSync(".next") && !bajada) throw new Error(".next no lo bajó este script: movelo o usá otro worktree");
  const tmp = mkdtempSync(path.join(tmpdir(), "sitio-"));
  execFileSync("gh", ["run", "download", corrida, "-R", "manu-180/calcular", "-n", "sitio", "-D", tmp], { stdio: "inherit" });
  rmSync(".next", { recursive: true, force: true });
  // Por la entrada estándar: el tar de Git Bash toma «C:\…» por el nombre de otra máquina.
  execFileSync("tar", ["-xzf", "-"], { stdio: [openSync(path.join(tmp, "sitio.tgz"), "r"), "inherit", "inherit"] });
  writeFileSync(MARCA, corrida);
  rmSync(tmp, { recursive: true, force: true });
}

// Las reglas por dominio ya están en el build. Con la variable puesta, next.config volvería a leer los países.
const env = { ...process.env };
delete env.NEXT_PUBLIC_SITIO_INTL_URL;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(puerto)], { env, stdio: "inherit" });

const calcularya = http.createServer((req, res) => {
  // Sin reusar conexiones: Next cierra las que quedan quietas y el pedido siguiente daba 502.
  const ida = http.request(
    { agent: false, host: "127.0.0.1", port: puerto, method: req.method, path: req.url, headers: { ...req.headers, host: "calcularya.com" } },
    (r) => {
      res.writeHead(r.statusCode ?? 502, r.headers);
      r.pipe(res);
    },
  );
  ida.on("error", () => res.writeHead(502).end());
  req.pipe(ida);
});
calcularya.listen(puerto + 1, "127.0.0.1", () => console.log(`calcular.ar http://localhost:${puerto} · calcularya.com http://localhost:${puerto + 1}`));

const cerrar = () => {
  next.kill();
  process.exit(0);
};
process.on("SIGINT", cerrar);
process.on("SIGTERM", cerrar);
next.on("exit", (c) => process.exit(c ?? 0));
