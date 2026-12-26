// Las ediciones con guion (ca-fr, us-es) contra las dos formas que puede tener la base: la de producción
// al 25/12/2026, sin 20261014120000 (su CHECK sólo acepta letras y tira la fila entera), y la que la tiene.
// Con ninguna se puede perder una visita, un evento ni el alta de una cuenta (las compras: check_pagos).
//
// Correr con: npx tsx scripts/check_ediciones_en_la_base.ts  (o vía scripts/check-all.ts)

import "./sin-server-only";
import { NextRequest } from "next/server";

type Fila = Record<string, unknown>;

const FORMA = { vieja: /^[a-z]{2,6}$/, nueva: /^([a-z]{2}(-[a-z]{2,3})?|global)$/ };
const UUID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

async function main() {
  process.env.NEXT_PUBLIC_SITIO_INTL_URL = "https://calcularya.com";
  process.env.NEXT_PUBLIC_CUENTAS_ACTIVAS = "1";
  process.env.SUPABASE_URL = "https://base.prueba";
  process.env.SUPABASE_SERVICE_KEY = "clave-de-prueba";

  let fallas = 0;
  let pasadas = 0;
  const igual = (hay: unknown, esperado: unknown, que: string) => {
    if (JSON.stringify(hay) === JSON.stringify(esperado)) return void pasadas++;
    fallas++;
    console.error(`❌ ${que}\n   hay:      ${JSON.stringify(hay)}\n   esperado: ${JSON.stringify(esperado)}`);
  };

  let base: keyof typeof FORMA = "vieja";
  let tiposViejos = false;
  let tablas = new Map<string, Fila[]>();
  const json = (c: unknown, status = 200) => new Response(JSON.stringify(c), { status, headers: { "Content-Type": "application/json" } });
  const rechazo = (tabla: string, regla: string) =>
    json({ code: "23514", message: `new row for relation "${tabla}" violates check constraint "${tabla}_${regla}_check"` }, 400);

  globalThis.fetch = (async (entrada: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url);
    const metodo = (init?.method ?? "GET").toUpperCase();
    if (url.origin !== "https://base.prueba") throw new Error(`pedido sin simular ${metodo} ${url.href}`);
    if (url.pathname.startsWith("/rest/v1/rpc/")) return new Response(null, { status: 204 });
    const tabla = url.pathname.split("/").pop()!;
    if (metodo === "GET") return json([]);
    const cuerpo = JSON.parse(String(init?.body)) as Fila | Fila[];
    const filas = Array.isArray(cuerpo) ? cuerpo : [cuerpo];
    if (base === "vieja" && tabla === "ca_eventos" && filas.some((f) => "pais" in f)) {
      return json({ code: "PGRST204", message: `Could not find the 'pais' column of '${tabla}' in the schema cache` }, 400);
    }
    if (filas.some((f) => "mercado" in f && !FORMA[base].test(String(f.mercado)))) return rechazo(tabla, "sitio_mercado");
    if (tiposViejos && filas.some((f) => f.tipo === "llegada")) return rechazo(tabla, "tipo");
    if (metodo === "PATCH") {
      if ("mercado" in filas[0]) tablas.set(tabla, [...(tablas.get(tabla) ?? []), ...filas]);
      return json([]);
    }
    tablas.set(tabla, [...(tablas.get(tabla) ?? []), ...filas]);
    return new Response(null, { status: 201 });
  }) as typeof fetch;

  const { POST } = await import("../src/app/api/e/route");
  const { registrarEvento } = await import("../src/lib/rastreo-servidor");
  const { asegurarPerfil, marcarOrigen } = await import("../src/lib/auth/perfil");
  const { esMercadoIntl, MERCADOS_INTL } = await import("../src/lib/medicion/mercados");

  console.warn = () => {};

  const ediciones = MERCADOS_INTL.map((m) => m.codigo).filter((c) => c.includes("-"));
  igual(ediciones.length > 0, true, "hay ediciones con guion para probar");
  igual(ediciones.filter((c) => !esMercadoIntl(c.split("-")[0])), [], "el país de cada edición también es un mercado");

  const mercadosDe = (tabla: string) => (tablas.get(tabla) ?? []).map((f) => f.mercado);
  let ip = 0;
  const mandar = (items: unknown[]) =>
    POST(
      new NextRequest("https://calcularya.com/api/e", {
        method: "POST",
        headers: {
          origin: "https://calcularya.com",
          "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36",
          "x-forwarded-for": `203.0.113.${++ip}`,
          "x-vercel-ip-country": "CA",
        },
        body: JSON.stringify({ vid: UUID(1), sid: UUID(2), i: items }),
      }),
    );

  for (const edicion of ediciones) {
    for (const modo of ["vieja", "nueva"] as const) {
      base = modo;
      tablas = new Map();
      const path = `/${edicion}/x`;
      const queda = modo === "vieja" ? edicion.split("-")[0] : edicion;
      const que = `${edicion}, base ${modo}`;

      await mandar([
        { t: "v", id: UUID(3), p: path, m: edicion },
        { t: "e", k: "copiar_resultado", p: path, m: edicion, v: UUID(3) },
        { t: "e", k: "error", p: path, m: edicion, v: UUID(3) },
      ]);
      igual(mercadosDe("ca_vistas"), [queda], `${que}: la visita queda guardada`);
      igual(mercadosDe("ca_eventos"), [queda, queda], `${que}: los eventos quedan guardados`);

      await registrarEvento({ tipo: "registro", path, origen: { sitio: "intl", mercado: edicion } });
      igual(mercadosDe("ca_eventos").slice(2), [queda], `${que}: el evento del servidor queda guardado`);

      const alta = await asegurarPerfil(UUID(4), "a@example.com", true, { sitio: "intl", mercado: edicion });
      igual([alta, mercadosDe("ca_perfiles")], [true, [queda]], `${que}: el alta de la cuenta sale bien`);
      await marcarOrigen("ca_calculos", UUID(5), UUID(4), { sitio: "intl", mercado: edicion });
      igual(mercadosDe("ca_calculos"), [queda], `${que}: el cálculo guardado queda marcado`);
    }
  }

  base = "vieja";
  tiposViejos = true;
  tablas = new Map();
  await mandar([
    { t: "e", k: "llegada", p: "/ca-fr/x", m: "ca-fr", pp: { ref: "abc234" } },
    { t: "e", k: "error", p: "/ca-fr/x", m: "ca-fr" },
  ]);
  igual(
    (tablas.get("ca_eventos") ?? []).map((f) => [f.tipo, f.mercado]),
    [["error", "ca"]],
    "un tipo que la base no conoce se descarta solo él y el resto queda en el país",
  );

  if (fallas) {
    console.error(`❌ check_ediciones_en_la_base: ${pasadas} ok, ${fallas} fallas`);
    process.exit(1);
  }
  console.log(`✅ check_ediciones_en_la_base: ${pasadas} ok (${ediciones.length} ediciones)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
