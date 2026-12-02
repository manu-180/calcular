// Manda la invitación de docs/abogados/invitacion.md a los estudios de docs/abogados/estudios-prospectos.csv.
//
//   npx tsx scripts/abogados/invitar.ts [--ver]         → muestra qué saldría, con --ver el texto (no manda nada)
//   ABOGADOS_INVITACION_APROBADA=1 npx tsx scripts/abogados/invitar.ts --enviar --provincia caba
//   (las visitas salen de ca_vistas, como en /abogados; --visitas 1.100 las fija a mano)
//
// El texto lo aprueba Manuel antes del primer envío (firma con su nombre). Cada estudio recibe una sola
// invitación: los ya invitados quedan en docs/abogados/invitaciones-enviadas.csv y se saltean.

import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PRECIO_MENSUAL, PRECIO_PRIMER_MES, RUTAS_DESPIDO, provincia } from "../../src/lib/abogados/catalogo";

// El proyecto compila los scripts a CommonJS: sin este main, el `await` suelto no deja ni arrancar.
async function main() {
  const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const csv = path.join(raiz, "docs/abogados/estudios-prospectos.csv");
  const enviadas = path.join(raiz, "docs/abogados/invitaciones-enviadas.csv");
  const plantilla = readFileSync(path.join(raiz, "docs/abogados/invitacion.md"), "utf8");
  const args = process.argv.slice(2);
  const valor = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const enviar = args.includes("--enviar");
  const soloProv = valor("--provincia");
  const visitas = valor("--visitas") ?? (await visitasDespido());

  // La misma cuenta que muestra /abogados (publico.ts): el estudio que abre el link ve el mismo número.
  async function visitasDespido(): Promise<string> {
    const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      console.error("Falta SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY para contar las visitas (o pasá --visitas).");
      process.exit(1);
    }
    const desde = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const rutas = RUTAS_DESPIDO.map((r) => `"${r}"`).join(",");
    const res = await fetch(`${url}/rest/v1/ca_vistas?select=id&sitio=eq.ar&ts=gt.${desde}&path=in.(${encodeURIComponent(rutas)})`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "count=exact", Range: "0-0" },
    });
    const total = Number(res.headers.get("content-range")?.split("/")[1]);
    if (!res.ok || !Number.isFinite(total)) {
      console.error(`No pude contar las visitas (${res.status}). Pasá --visitas.`);
      process.exit(1);
    }
    return total.toLocaleString("es-AR");
  }

  function filas(texto: string): Record<string, string>[] {
    const [cab, ...resto] = texto.trim().split(/\r?\n/);
    const col = cab.split(",");
    return resto.map((l) => {
      const v: string[] = [];
      let cur = "";
      let q = false;
      for (const ch of l) {
        if (ch === '"') q = !q;
        else if (ch === "," && !q) {
          v.push(cur);
          cur = "";
        } else cur += ch;
      }
      v.push(cur);
      return Object.fromEntries(col.map((c, i) => [c, (v[i] ?? "").trim()]));
    });
  }

  const fmt = (n: number) => `$${n.toLocaleString("es-AR")}`;
  const ya = existsSync(enviadas)
    ? new Set(readFileSync(enviadas, "utf8").split(/\r?\n/).map((l) => l.split(",")[0]))
    : new Set<string>();
  const cuerpoBase = plantilla.split(/\r?\n---\r?\n/)[1].trim();
  const asuntoBase = /\*\*Asunto:\*\* (.+)/.exec(plantilla)![1];

  if (enviar && process.env.ABOGADOS_INVITACION_APROBADA !== "1") {
    console.error("El texto de la invitación no está aprobado por Manuel (ABOGADOS_INVITACION_APROBADA=1). No mando nada.");
    process.exit(1);
  }
  if (enviar && !process.env.RESEND_API_KEY) {
    console.error("Falta RESEND_API_KEY (envkit run -p calcular-ar --only RESEND_API_KEY -- ...).");
    process.exit(1);
  }

  const destinos = filas(readFileSync(csv, "utf8")).filter(
    (f) => f.email && !ya.has(f.email) && (!soloProv || f.provincia === soloProv),
  );

  for (const f of destinos) {
    const p = provincia(f.provincia);
    if (!p) continue;
    const reemplazar = (t: string) =>
      t
        .replaceAll("{{estudio}}", f.estudio)
        .replaceAll("{{provincia}}", p.nombre)
        .replaceAll("{{visitas}}", visitas)
        .replaceAll("{{precio}}", fmt(PRECIO_MENSUAL[p.zona]))
        .replaceAll("{{precio_primer_mes}}", fmt(PRECIO_PRIMER_MES));
    const asunto = reemplazar(asuntoBase);
    // La plantilla está cortada a 100 columnas para leerla en el repo; el mail va en párrafos enteros
    // o en el celular se ven renglones partidos a la mitad.
    // La firma (último párrafo) conserva sus renglones.
    const parrafos = reemplazar(cuerpoBase).split(/\n{2,}/);
    const firma = parrafos.pop() ?? "";
    const texto = [...parrafos.map((p) => p.replace(/\n/g, " ")), firma].join("\n\n");
    if (!enviar) {
      console.log(`— ${f.email} · ${asunto}`);
      if (args.includes("--ver")) console.log(`\n${texto}\n`);
      continue;
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: "Manuel de calcular.ar <soporte@calcular.ar>", to: [f.email], subject: asunto, text: texto }),
    });
    console.log(res.ok ? `✓ ${f.email}` : `✗ ${f.email} ${res.status}`);
    if (res.ok) appendFileSync(enviadas, `${f.email},${f.provincia},${new Date().toISOString()}\n`);
    await new Promise((r) => setTimeout(r, 700));
  }
  console.log(enviar ? "Listo." : `${destinos.length} invitaciones saldrían. Nada enviado.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
