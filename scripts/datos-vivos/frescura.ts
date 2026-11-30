// Guarda en ca_frescura la foto del semáforo que dejó la corrida de datos-vivos
// (.datos-vivos/frescura.json). Lo corre .github/workflows/datos-vivos.yml al final; si falla no frena
// nada: la vista del panel muestra la última foto que llegó y cuándo.
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { entradaDe } from "../../src/lib/datos-vivos/inventario";

type FilaFoto = { campo: string; valorActual: string; vence: string; venceTexto: string; accion: string; esperandoFuente: string | null };

async function main() {
  const archivo = process.argv[2] ?? ".datos-vivos/frescura.json";
  if (!existsSync(archivo)) return console.log(`frescura: no hay ${archivo}, nada que guardar`);
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return console.log("frescura: faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY");
  const foto = JSON.parse(readFileSync(archivo, "utf8")) as { generadoEl: string; filas: FilaFoto[] };
  const db = createClient(url, key, { auth: { persistSession: false } });
  const filas = foto.filas.map((f) => ({
    campo: f.campo.slice(0, 200),
    clave: entradaDe(f.campo)?.clave ?? null,
    valor_actual: f.valorActual.slice(0, 500),
    vence: f.vence,
    vence_texto: f.venceTexto.slice(0, 200),
    accion: f.accion.slice(0, 1000),
    esperando_fuente: f.esperandoFuente?.slice(0, 500) ?? null,
    visto_el: foto.generadoEl,
  }));
  const { error } = await db.from("ca_frescura").upsert(filas, { onConflict: "campo" });
  if (error) throw new Error(`ca_frescura: ${error.message}`);
  // Lo que el semáforo ya no vigila (un gremio que salió, un año que rotó) sale de la vista.
  const { error: e2 } = await db.from("ca_frescura").delete().lt("visto_el", foto.generadoEl);
  if (e2) console.error(`ca_frescura (limpieza): ${e2.message}`);
  console.log(`frescura: ${filas.length} datos guardados`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
