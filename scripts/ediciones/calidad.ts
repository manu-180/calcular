// Compuerta de calidad de un candidato a volver al índice: datos propios de verdad. Google sacó el
// sitio por ediciones que repetían el mismo texto con otra bandera; una edición entra sólo si tiene
// fuente oficial conectada y al día, valores que no son de otro país y textos que no son un calco.
import { esUniversal } from "../../src/motor/registro";
import type { FechaISO, PaisDefinido } from "../../src/motor/tipos";
import { semaforoPais } from "../datos-paises/lib/semaforo";

export type Calidad = { ok: true } | { ok: false; motivo: string };

/** Similitud de Jaccard entre los shingles de 5 palabras de dos textos ya normalizados. */
export function similitud(a: string, b: string): number {
  const sh = (t: string) => {
    const p = t.split(" ").filter(Boolean);
    const s = new Set<string>();
    for (let i = 0; i + 5 <= p.length; i++) s.add(p.slice(i, i + 5).join(" "));
    return s;
  };
  const A = sh(a);
  const B = sh(b);
  if (!A.size || !B.size) return 0;
  let comun = 0;
  for (const x of A) if (B.has(x)) comun++;
  return comun / (A.size + B.size - comun);
}

/** Texto de una calculadora sin lo que cambia de un país a otro: nombre, montos y fechas. */
export function normalizar(texto: string, nombrePais: string): string {
  return texto
    .toLowerCase()
    .replaceAll(nombrePais.toLowerCase(), " ")
    .replace(/[\d.,]+/g, " ")
    .replace(/[^\p{L}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function textoDe(p: PaisDefinido, concepto: string): string | null {
  const c = p.calculadoras.find((x) => x.definicion.concepto === concepto && !esUniversal(x));
  if (!c) return null;
  const k = c.contenido;
  return normalizar([k.h1, k.description, ...k.intro, ...k.comoSeCalcula, ...(k.ejemplo ?? []), ...k.faq.flatMap((f) => [f.pregunta, f.respuesta])].join(" "), p.mercado.nombre);
}

export const UMBRAL_CALCO = 0.8;
/** Más de un tercio de las calculadoras calcadas de otra edición: no tiene texto propio. */
export const MAX_CALCADAS = 1 / 3;

export function evaluar(candidato: PaisDefinido, otros: readonly PaisDefinido[], hoy: FechaISO): Calidad {
  const m = candidato.mercado;
  if (candidato.errores.length) return { ok: false, motivo: `tiene ${candidato.errores.length} error(es) de datos` };
  if (candidato.detectores.length === 0) return { ok: false, motivo: "no tiene ninguna fuente oficial conectada (sin detectores en fuentes.ts)" };
  const rojos = semaforoPais(candidato, hoy).items.filter((i) => i.nivel === "rojo");
  if (rojos.length) return { ok: false, motivo: `datos vencidos: ${rojos.slice(0, 2).map((r) => r.texto).join("; ")}` };

  // Otro país: no la misma edición ni otra edición del mismo país (ca y ca-fr comparten datos a propósito).
  const pais = (p: PaisDefinido) => p.edicionDe ?? p.mercado.codigo;
  const ajenos = otros.filter((o) => pais(o) !== pais(candidato));

  // Valores copiados: los mismos últimos valores que otro país, citando otra fuente. Con la misma fuente
  // (el euríbor del BCE en dos países del euro) es el mismo dato, no una copia.
  const host = (u: string) => new URL(u).hostname;
  for (const s of candidato.series) {
    const ult = JSON.stringify(s.puntos.slice(-4).map((p) => p[1]));
    if (s.puntos.length < 3) continue;
    for (const o of ajenos) {
      const igual = o.series.find((x) => JSON.stringify(x.puntos.slice(-4).map((p) => p[1])) === ult && host(x.fuente.url) !== host(s.fuente.url));
      if (igual) return { ok: false, motivo: `la serie ${s.id} tiene los mismos valores que ${igual.id} con otra fuente` };
    }
  }

  // Textos calcados de otra edición en el mismo idioma.
  const mismoIdioma = ajenos.filter((o) => o.mercado.idioma === m.idioma);
  // Las universales (préstamo, tasa efectiva) son la misma calculadora en todas las ediciones a propósito
  // y tienen su propia poda (src/motor/universales/poda.ts): se mide el texto de las del país.
  const conceptos = [...new Set(candidato.calculadoras.filter((c) => !esUniversal(c)).map((c) => c.definicion.concepto).filter((c) => c !== "propio"))];
  if (conceptos.length === 0 && !candidato.calculadoras.some((c) => !esUniversal(c))) return { ok: false, motivo: "no tiene calculadoras propias del país" };
  let calcadas = 0;
  let peor = { concepto: "", con: "", sim: 0 };
  for (const concepto of conceptos) {
    const propio = textoDe(candidato, concepto);
    if (!propio) continue;
    let max = 0;
    let con = "";
    for (const o of mismoIdioma) {
      const t = textoDe(o, concepto);
      if (!t) continue;
      const sim = similitud(propio, t);
      if (sim > max) [max, con] = [sim, o.mercado.codigo];
    }
    if (max >= UMBRAL_CALCO) calcadas++;
    if (max > peor.sim) peor = { concepto, con, sim: max };
  }
  if (conceptos.length && calcadas / conceptos.length > MAX_CALCADAS) {
    return { ok: false, motivo: `${calcadas} de ${conceptos.length} calculadoras repiten el texto de otra edición (la peor: ${peor.concepto}, ${Math.round(peor.sim * 100)} % igual a ${peor.con})` };
  }
  return { ok: true };
}
