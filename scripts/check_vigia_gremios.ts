// El semáforo le pregunta al gremio aunque la escala cargada llegue a meses futuros.
// Uso: npx tsx scripts/check_vigia_gremios.ts   (sin red: las páginas son de mentira)
import { readFileSync } from "node:fs";
import path from "node:path";
import { hallazgosDelSemaforo } from "../src/lib/datos-vivos/vencidos";
import { fuenteDe, rastrearFuente } from "./vigia/circulares-gremios";
import { aplicarVeredicto, veredictoDe } from "./vigia/veredicto-gremios";

let fallas = 0;
const check = (que: string, ok: boolean, detalle?: unknown) => {
  console.log(`${ok ? "OK  " : "FAIL"} ${que}${ok ? "" : ` ${JSON.stringify(detalle)}`}`);
  if (!ok) fallas++;
};

const HOY = "2026-10-30";
const dia = (iso: string) => new Date(`${iso}T12:00:00Z`);
const fila = (vence: string) => ({ valorActual: "julio a diciembre", vence: dia(vence), venceTexto: vence, accion: "Cargar la escala.", esperandoFuente: undefined as string | undefined });
type Fila = ReturnType<typeof fila>;
const FAECYS = "https://www.faecys.org.ar";
const PORTADA = `${FAECYS}/category/secretarias/asuntos-laborales/escalas-y-acuerdos/`;
const comercio = fuenteDe("comercio");
const [, , SUBIDOS] = comercio.urls;

async function semaforo(paginas: Record<string, string>, f: Fila): Promise<Fila> {
  const r = await rastrearFuente(comercio, async (url) => paginas[url] ?? null);
  aplicarVeredicto(f, veredictoDe(r), { comprobado: HOY, vencida: f.vence < dia(HOY) });
  return f;
}
const vencida = (f: Fila) => f.vence < dia(HOY) && !f.esperandoFuente;

async function main() {
  // Lo que pasó el 28/10/2026: escala cargada hasta diciembre y un acuerdo nuevo que la reemplazaba desde octubre.
  const nota = `${FAECYS}/circular-acuerdo-28-octubre-2099/`;
  const visor = `<iframe src="${FAECYS}/visor/viewer.html?file=${FAECYS}/uploads/2099/10/CIRCULAR-ACUERDO-NUEVO.pdf"></iframe>`;
  const conNota = await semaforo({ [PORTADA]: `<a href="${nota}">Circular</a>`, [nota]: visor }, fila("2026-12-31"));
  check("una circular nueva vence la escala aunque llegue a diciembre", vencida(conNota), conNota);
  check("y el aviso dice cuál es", conNota.valorActual.includes("CIRCULAR-ACUERDO-NUEVO.pdf"), conNota.valorActual);

  const subidos = "\uFEFF" + JSON.stringify([{ source_url: `${FAECYS}/uploads/2099/10/CIRCULAR-ACUERDO-NUEVO.pdf` }]).replaceAll("/", "\\/");
  check("la ve por los PDF subidos aunque la portada no la enlace", vencida(await semaforo({ [PORTADA]: "<p>Inicio</p>", [SUBIDOS]: subidos }, fila("2026-12-31"))));

  const turismo = `<a href="${FAECYS}/uploads/2099/11/CIRCULAR-ACUERDO-NOVIEMBRE-TURISMO.pdf">Turismo</a>`;
  const otra = await semaforo({ [PORTADA]: turismo }, fila("2026-12-31"));
  check("la circular de otra rama no vence la escala", !vencida(otra) && !otra.esperandoFuente, otra);

  const ruido = ["05/Circular-Temporada-2026-2027.pdf", "10/Circular-Lomas-1.pdf", "10/Circular-N44-Tender-redes-nos-fortalece-C.pdf"]
    .map((r) => `<a href="${FAECYS}/uploads/2026/${r}">Circular</a>`)
    .join("");
  check("una circular de hoteles, aniversarios o cursos no vence la escala", !vencida(await semaforo({ [PORTADA]: ruido }, fila("2026-12-31"))));

  const cargada = `<a href="${FAECYS}/uploads/2026/10/CIRCULAR-ESCALAS-ACUERDO-OCTUBRE-2026-CCT-130.pdf">Escalas</a>`;
  const alDia = await semaforo({ [PORTADA]: cargada }, fila("2027-05-31"));
  check("con la circular ya cargada la fila queda como estaba", !vencida(alDia) && !alDia.esperandoFuente && alDia.venceTexto === "2027-05-31", alDia);

  const espera = await semaforo({ [PORTADA]: cargada }, fila("2026-09-30"));
  check("vencida por calendario y sin circular nueva, espera al gremio", Boolean(espera.esperandoFuente), espera);

  for (const [que, paginas] of [["el sitio no contesta", {}], ["contesta sin un solo PDF", { [PORTADA]: "<p>Mantenimiento</p>" }]] as const) {
    const vieja = await semaforo(paginas, fila("2026-09-30"));
    check(`si ${que}, no se da por esperada una escala vencida`, vencida(vieja), vieja);
    const futura = await semaforo(paginas, fila("2026-12-31"));
    check(`si ${que}, tampoco se vence una al día`, !vencida(futura) && !futura.esperandoFuente, futura);
  }

  // El aviso tiene que llegar: por el mail del cron y con el workflow en rojo.
  const foto = (campo: string, vence: string, esperandoFuente: string | null = null, visto = HOY) => ({
    campo,
    valorActual: "la escala llega hasta diciembre",
    vence,
    venceTexto: "VENCIDA",
    accion: "CARGAR YA",
    esperandoFuente,
    vistoEl: `${visto}T21:40:00+00:00`,
  });
  const alMail = hallazgosDelSemaforo(
    [foto("Escalas comercio", "2026-10-29"), foto("Escalas uocra", "2026-10-15", "El gremio no publicó"), foto("Escalas camioneros", "2027-02-28")],
    HOY,
  );
  check("al mail va lo vencido con el reemplazo publicado y nada más", alMail.length === 1 && alMail[0].dato === "Escalas comercio" && alMail[0].severidad === "accion", alMail);
  const quieto = hallazgosDelSemaforo([foto("Escalas comercio", "2027-05-31", null, "2026-10-25")], HOY);
  check("si el motor no corre hace más de tres días, avisa eso", quieto.length === 1 && quieto[0].dato === "Motor de datos vivos", quieto);
  check("sin foto no inventa un vencimiento", hallazgosDelSemaforo([], HOY).length === 0);

  const nueva = await semaforo({ [PORTADA]: `<a href="${FAECYS}/uploads/2099/10/CIRCULAR-ESCALAS-ACUERDO-NUEVO-2099.pdf">Escalas</a>` }, fila("2027-05-31"));
  const yml = readFileSync(path.join(import.meta.dirname, "..", ".github", "workflows", "datos-vivos.yml"), "utf8");
  const buscado = /grep -q "([^"]+)" \.datos-vivos\/alerta\.md/.exec(yml)?.[1];
  check("el workflow queda en rojo con el mismo texto que escribe el veredicto", Boolean(buscado && nueva.venceTexto.includes(buscado)), { buscado, texto: nueva.venceTexto });

  if (fallas) {
    console.error(`\n${fallas} FALLAS`);
    process.exit(1);
  }
  console.log("\nTODO OK");
}

main();
