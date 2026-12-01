import type { Metadata } from "next";
import Link from "next/link";
import { CONVENIOS, escala } from "@/lib/contadores/escalas";
import { PLANES } from "@/lib/contadores/planes";
import { diaAR } from "@/lib/hora-argentina";
import { openGraphDe } from "@/lib/seo";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "API de escalas de convenios colectivos argentinos",
  description:
    "API REST con las escalas de Comercio, UOCRA y Camioneros verificadas contra la fuente oficial: básico, sumas no remunerativas, fuente y fecha. Gratis hasta 300 consultas por mes.",
  alternates: { canonical: "/contadores/api" },
  openGraph: openGraphDe({ ruta: "/contadores/api", titulo: "API de escalas de convenios", bajada: "Básico, sumas no remunerativas y fuente oficial" }),
};

function Codigo({ titulo, children }: { titulo: string; children: string }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-zinc-950 shadow-[var(--shadow-alzada)]">
      <div className="border-b border-white/10 px-4 py-2.5 text-[12px] font-medium text-zinc-400">{titulo}</div>
      <pre className="overflow-auto p-4 font-mono text-[12.5px] leading-relaxed text-zinc-100">{children}</pre>
    </div>
  );
}

const h2 = "scroll-mt-24 text-xl font-semibold tracking-tight text-zinc-900";

export default function DocsApi() {
  const hoy = diaAR().slice(0, 7);
  const r = escala({ convenio: "uocra", categoria: "oficial", zona: "b" }, hoy);
  const ejemplo = r.ok ? JSON.stringify({ data: r.escala }, null, 2) : "";
  return (
    <main className="bg-[var(--ca-papel)]">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[220px_1fr] lg:py-20">
        <nav aria-label="Secciones" className="hidden lg:block">
          <ul className="sticky top-24 space-y-2 text-[15px] text-zinc-600">
            {[["empezar", "Empezar"], ["escalas", "GET /escalas"], ["convenios", "GET /convenios"], ["errores", "Errores"], ["limites", "Límites"]].map(([id, t]) => (
              <li key={id}><a href={`#${id}`} className="hover:text-zinc-900">{t}</a></li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 max-w-3xl space-y-14">
          <header>
            <p className="text-sm font-semibold text-emerald-700">API de escalas · v1</p>
            <h1 className="mt-3 text-display font-semibold text-zinc-900 [text-wrap:balance]">Escalas de convenios, por API</h1>
            <p className="mt-5 text-lg leading-relaxed text-zinc-600">
              Básico, sumas no remunerativas, fuente oficial y fecha de verificación. Gratis hasta {PLANES.gratis.pedidosApi} consultas por mes.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/contadores/panel" className="inline-flex min-h-11 items-center rounded-xl bg-zinc-900 px-5 text-sm font-semibold text-white transition-[background-color,transform] hover:bg-zinc-800 active:scale-[0.98]">
                Crear mi clave gratis
              </Link>
              <a href="/api/v1/openapi.json" className="inline-flex min-h-11 items-center rounded-xl bg-white px-5 text-sm font-semibold text-zinc-900 ring-1 ring-zinc-900/10 transition-[background-color,transform] hover:bg-zinc-50 active:scale-[0.98]">
                OpenAPI 3.1
              </a>
            </div>
          </header>

          <section id="empezar" className="space-y-4">
            <h2 className={h2}>Empezar</h2>
            <p className="text-zinc-600">Creá una clave en tu cuenta y mandala en cada pedido.</p>
            <Codigo titulo="curl">{`curl "https://calcular.ar/api/v1/escalas?convenio=comercio&categoria=vendedor-b" \\
  -H "Authorization: Bearer ca_live_TU_CLAVE"`}</Codigo>
            <Codigo titulo="Google Sheets (Apps Script)">{`function ESCALA(convenio, categoria, mes) {
  const url = "https://calcular.ar/api/v1/escalas?convenio=" + convenio +
    "&categoria=" + categoria + (mes ? "&mes=" + mes : "");
  const r = UrlFetchApp.fetch(url, { headers: { Authorization: "Bearer ca_live_TU_CLAVE" } });
  return JSON.parse(r.getContentText()).data.basico;
}`}</Codigo>
          </section>

          <section id="escalas" className="space-y-4">
            <h2 className={h2}>GET /api/v1/escalas</h2>
            <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-zinc-900/[0.06]">
              <table className="w-full text-left text-[14px]">
                <tbody className="divide-y divide-zinc-900/[0.05]">
                  {[
                    ["convenio", "obligatorio", CONVENIOS.map((c) => c.id).join(" · ")],
                    ["categoria", "obligatorio", "Id de la categoría (sale de /convenios)"],
                    ["mes", "opcional", "AAAA-MM. Sin mes: el vigente o el último cargado"],
                    ["zona", "UOCRA", "a · b · c · c-austral (por defecto a)"],
                    ["rama", "UOCRA 577/10", "canalizacion · lineas · empalme"],
                  ].map(([n, o, d]) => (
                    <tr key={n}>
                      <td className="px-4 py-3 font-mono text-zinc-900">{n}</td>
                      <td className="px-4 py-3 text-zinc-500">{o}</td>
                      <td className="px-4 py-3 text-zinc-700">{d}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-zinc-600">
              En UOCRA, <code className="font-mono text-[14px]">basico</code> es el jornal por hora con el adicional de zona (<code className="font-mono text-[14px]">unidad: &quot;hora&quot;</code>), salvo el sereno, que es mensual.
            </p>
            <Codigo titulo="Respuesta (datos reales de hoy)">{ejemplo}</Codigo>
          </section>

          <section id="convenios" className="space-y-4">
            <h2 className={h2}>GET /api/v1/convenios</h2>
            <p className="text-zinc-600">Convenios, categorías, zonas, ramas y meses cargados. Cuenta como una consulta.</p>
          </section>

          <section id="errores" className="space-y-4">
            <h2 className={h2}>Errores</h2>
            <Codigo titulo="Forma">{`{ "error": { "codigo": "tope_mensual", "mensaje": "…", "docs": "https://calcular.ar/contadores/api" } }`}</Codigo>
            <ul className="space-y-2 text-[15px] text-zinc-700">
              <li><code className="font-mono">400</code> faltan_datos, convenio_invalido, categoria_invalido, mes_invalido, zona_invalido, rama_invalido</li>
              <li><code className="font-mono">401</code> sin_clave, clave_invalida</li>
              <li><code className="font-mono">429</code> rafaga (más de 120 por minuto), tope_mensual</li>
              <li><code className="font-mono">503</code> no_disponible: reintentá</li>
            </ul>
          </section>

          <section id="limites" className="space-y-4">
            <h2 className={h2}>Límites</h2>
            <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-zinc-900/[0.06]">
              <table className="w-full text-left text-[14px]">
                <tbody className="divide-y divide-zinc-900/[0.05]">
                  {Object.values(PLANES).map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-semibold text-zinc-900">{p.nombre}</td>
                      <td className="px-4 py-3 tabular-nums text-zinc-700">{p.pedidosApi.toLocaleString("es-AR")} consultas por mes</td>
                      <td className="px-4 py-3 tabular-nums text-zinc-500">{p.precio ? `$${p.precio.toLocaleString("es-AR")} / mes` : "Gratis"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-zinc-600">Cada respuesta trae <code className="font-mono text-[14px]">X-RateLimit-Remaining</code>. La cuota se renueva el primer día de cada mes.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
