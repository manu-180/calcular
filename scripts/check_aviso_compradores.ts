// El aviso de escala nueva a quien compró la planilla: a quién sí, a quién no, y que nace apagado.
import "./sin-server-only";
import { avisarCompradores, avisoCompradoresActivo, elegirAvisos, novedadReciente, type CompraAvisable } from "../src/lib/compra/aviso-escala";
import type { Novedad } from "../src/lib/novedades";
import { mailEscalaParaComprador } from "../src/lib/suscripcion/emails";

let ok = 0;
let mal = 0;
function check(nombre: string, cond: boolean, detalle: unknown = "") {
  if (cond) ok++;
  else {
    mal++;
    console.error(`FALLA ${nombre}: ${JSON.stringify(detalle)}`);
  }
}

const novedad = (serie: string, cargadoEl: string, tipo: Novedad["tipo"] = "dato"): Novedad => ({
  id: `${serie}-${cargadoEl}`, serie, organismo: "x", tipo, cargadoEl, titulo: `Escala de ${serie}`, detalle: "Detalle & más.", fuente: { nombre: "f", url: "https://x" }, rutas: ["/convenios"],
});
const compra = (id: string, producto: string, email: string | null, pagado_at: string): CompraAvisable => ({ mp_payment_id: id, producto, email, pagado_at });
const HOY = "2026-12-28";
const novedades = [novedad("comercio", "2026-12-24", "correccion"), novedad("uocra", "2026-12-24"), novedad("camioneros", "2026-10-10")];
const base = { hoy: HOY, novedades, yaAvisados: new Set<string>(), suscriptos: new Set<string>() };

const compras = [
  compra("1", "planilla-comercio", "ana@x.com", "2026-11-10T15:00:00Z"),
  compra("2", "planilla-comercio", "Ana@x.com ", "2026-12-01T15:00:00Z"),
  compra("3", "planilla-uocra", "ana@x.com", "2026-09-10T15:00:00Z"),
  compra("4", "planilla-comercio", "beto@x.com", "2026-12-26T15:00:00Z"),
  compra("5", "planilla-comercio", "caro@x.com", "2025-11-10T15:00:00Z"),
  compra("6", "planilla-camioneros", "dani@x.com", "2026-09-10T15:00:00Z"),
  compra("7", "planilla-comercio", null, "2026-11-10T15:00:00Z"),
  compra("8", "informe-inflacion", "eva@x.com", "2026-11-10T15:00:00Z"),
  compra("9", "planilla-comercio", "fede@x.com", "2026-12-24T02:30:00Z"),
  compra("10", "planilla-comercio", "gina@x.com", "2026-12-24T13:00:00Z"),
  compra("11", "planilla-comercio", "hugo@x.com", "2026-12-25T13:00:00Z"),
];
const a = elegirAvisos({ ...base, compras });
const de = (email: string) => a.filter((x) => x.email.toLowerCase() === email).map((x) => `${x.slug}:${x.paymentId}`).sort();
check("uno por planilla, con el enlace de la última compra", de("ana@x.com").join() === "planilla-comercio:2,planilla-uocra:3", de("ana@x.com"));
check("el que compró después del cambio ya la tiene", de("beto@x.com").length === 0, de("beto@x.com"));
check("pasados los 12 meses no", de("caro@x.com").length === 0, de("caro@x.com"));
check("una novedad vieja no se avisa", de("dani@x.com").length === 0 && novedadReciente("planilla-camioneros", HOY, novedades) === null);
check("sin mail o sin escala, no", a.every((x) => x.paymentId !== "7" && x.paymentId !== "8"));
check("la noche del 23 en Argentina es antes del 24 aunque en UTC ya sea 24", de("fede@x.com").length === 1, de("fede@x.com"));
check("el que compró el mismo día del cambio entra, porque la escala nueva sube a la noche", de("gina@x.com").length === 1 && de("hugo@x.com").length === 0, a);
check("el ya avisado no se repite", elegirAvisos({ ...base, compras, yaAvisados: new Set(["comercio-2026-12-24|ana@x.com"]) }).every((x) => !(x.slug === "planilla-comercio" && x.email.toLowerCase() === "ana@x.com")));
check("el suscripto recibe el suyo, no éste", elegirAvisos({ ...base, compras, suscriptos: new Set(["planilla-uocra|ana@x.com"]) }).every((x) => x.slug !== "planilla-uocra"));

const m = mailEscalaParaComprador({ nombre: "Comercio", detalle: "Subió <b> & más.", correccion: true, urlDescarga: "https://calcular.ar/x?payment_id=1&y=2" });
check("la corrección lo dice en el asunto", /^Corregimos la planilla de Comercio/.test(m.asunto), m.asunto);
check("el mail escapa y no deja huecos", m.html.includes("&lt;b&gt;") && m.html.includes("payment_id=1&amp;y=2") && !/undefined|NaN/.test(m.html));

async function main() {
  delete process.env.AVISO_COMPRADORES;
  let llamadas = 0;
  globalThis.fetch = (async () => {
    llamadas++;
    return new Response("[]", { status: 200 });
  }) as typeof fetch;
  const r = await avisarCompradores();
  check("nace apagado: ni consulta la base ni escribe", !avisoCompradoresActivo() && !r.activo && r.enviados === 0 && llamadas === 0, { r, llamadas });
  console.log(`${ok} OK, ${mal} fallas`);
  process.exit(mal ? 1 : 0);
}
void main();
