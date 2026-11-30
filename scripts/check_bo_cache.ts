// Una edición pasada del Boletín Oficial no cambia: se guarda en disco y la corrida siguiente no la
// vuelve a pedir (datos-vivos pedía 45 ediciones por día con esperas por 429: 16 min de Actions).
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "bo-cache-"));
process.env.BO_CACHE_DIR = dir;

let fallas = 0;
const ok = (c: boolean, q: string) => (c ? console.log(`OK   ${q}`) : (fallas++, console.error(`✗ ${q}`)));

(async () => {
  const bo = await import("./vigia/boletin-oficial");
  const aviso = { id: "123", fecha: "2026-11-03", titulo: "COMISIÓN NACIONAL DE TRABAJO EN CASAS PARTICULARES Resolución 8/2026", url: "https://www.boletinoficial.gob.ar/detalleAviso/primera/123/20261103" };
  writeFileSync(path.join(dir, "primera-2026-11-03.json"), JSON.stringify([aviso]));

  const fetchReal = globalThis.fetch;
  let pedidos = 0;
  globalThis.fetch = (async () => {
    pedidos++;
    throw new Error("sin red en el test");
  }) as typeof fetch;
  const r = await bo.listarSeccion("primera", "2026-11-03");
  ok(JSON.stringify(r) === JSON.stringify([aviso]), "una edición pasada guardada sale del disco");
  ok(pedidos === 0, "y no se pide a la red");
  ok(bo.enDisco("primera", "2026-11-03"), "enDisco la reconoce");
  const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  writeFileSync(path.join(dir, `primera-${hoy}.json`), "[]");
  ok(!bo.enDisco("primera", hoy), "la edición de hoy nunca sale del disco: todavía puede crecer");
  globalThis.fetch = fetchReal;

  rmSync(dir, { recursive: true, force: true });
  if (fallas) {
    console.error(`check_bo_cache: ${fallas} falla(s)`);
    process.exit(1);
  }
  console.log("check_bo_cache: OK");
  void readFileSync;
})();
