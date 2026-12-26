// Suscripción a la planilla (src/lib/suscripcion/). Lo que acá se rompe en silencio:
//   · un precio de suscripción igual al de una planilla suelta → el webhook de pagos sueltos lo
//     tomaría por una venta de Comercio y le mandaría la planilla equivocada
//   · una referencia que no se puede leer de vuelta → el cobro no encuentra su suscripción
//   · una huella que cambia sin que cambie la escala → mails de «escala nueva» falsos todos los días
//   · un enlace de descarga que vale con cualquier token
//
// Correr con: npx tsx scripts/check_suscripcion.ts  (o vía scripts/check-all.ts)

import "./sin-server-only";
import { CATALOGO } from "../src/lib/mp";
import { SUSCRIPCIONES, esReferenciaSuscripcion, motivo, idDeReferencia, referencia } from "../src/lib/suscripcion/catalogo";
import { ultimasEscalas, versionActual } from "../src/lib/suscripcion/version";
import { MESES_CAMIONEROS } from "../src/data/convenios/camioneros";
import { MESES_COMERCIO } from "../src/data/convenios/comercio";
import { mailNuevaEscala } from "../src/lib/suscripcion/emails";
import { nuevoToken, pagadoHasta, puedeDescargar, tokenValido, type Suscripcion } from "../src/lib/suscripcion/servidor";

let fallas = 0;
function ok(cond: unknown, msg: string) {
  if (!cond) {
    fallas++;
    console.error("FALLA:", msg);
  }
}

const preciosSueltos = new Set(CATALOGO.flatMap((p) => [p.precio, ...(p.preciosAnteriores ?? [])]));
for (const [slug, o] of Object.entries(SUSCRIPCIONES)) {
  if (!o) continue;
  ok(!preciosSueltos.has(o.mensual) && !preciosSueltos.has(o.anual), `${slug}: un precio de suscripción coincide con uno suelto`);
  ok(o.anual < o.mensual * 12, `${slug}: el anual no tiene descuento`);
  ok(motivo(o, "mensual").length <= 60 && motivo(o, "anual").length <= 60, `${slug}: el motivo pasa los 60 caracteres que acepta MP`);
  ok(o.producto.slug === slug, `${slug}: oferta apunta a otro producto`);
  const v1 = versionActual(o.producto.slug);
  const v2 = versionActual(o.producto.slug);
  ok(v1 && v2 && v1.huella === v2.huella && v1.huella.length === 24, `${slug}: huella inestable`);
  ok(v1?.ultimaEscala, `${slug}: sin etiqueta de última escala`);
  ok(ultimasEscalas(o.producto.slug, 3).length === 3, `${slug}: no hay 3 escalas para mostrar`);
}

// Anotar cuándo se cargó un mes no es una escala nueva; cambiar un importe sí.
{
  const antes = versionActual("planilla-comercio")!.huella;
  const mes = MESES_COMERCIO[0];
  const { cargadoISO } = mes;
  mes.cargadoISO = "2000-01-01";
  ok(versionActual("planilla-comercio")!.huella === antes, "la fecha de carga cambia la huella: saldría un mail falso de escala nueva");
  mes.cargadoISO = cargadoISO;
  mes.basicos["vendedor-b"] += 1;
  ok(versionActual("planilla-comercio")!.huella !== antes, "un básico nuevo no cambia la huella: el suscriptor no se entera");
  mes.basicos["vendedor-b"] -= 1;
  ok(versionActual("planilla-comercio")!.huella === antes, "la huella no volvió a su valor");

  const camioneros = versionActual("planilla-camioneros")!.huella;
  const ultimo = MESES_CAMIONEROS.at(-1)!;
  const { aumentoPct } = ultimo;
  ultimo.aumentoPct = 99;
  ok(versionActual("planilla-camioneros")!.huella === camioneros, "anotar el % del acuerdo cambia la huella: saldría un mail falso de escala nueva");
  ultimo.aumentoPct = aumentoPct;
}

{
  const d = { nombre: "Comercio", titulo: "Planilla & más", plan: "mensual" as const, monto: 1, ultimaEscala: "Mayo 2027", urlDescarga: "https://calcular.ar/x?a=1&b=2", urlBaja: "https://calcular.ar/b" };
  const nueva = mailNuevaEscala(d);
  const corregida = mailNuevaEscala(d, "El básico de octubre estaba <mal>.");
  ok(/^Escala nueva de Comercio/.test(nueva.asunto) && /liquidá con los números nuevos/.test(nueva.html), "el mail de escala nueva perdió su texto");
  ok(/^Corregimos la planilla de Comercio/.test(corregida.asunto) && corregida.html.includes("estaba &lt;mal&gt;.") && !/Hay una escala nueva/.test(corregida.html), "una corrección se anuncia como si fuera un aumento");
  ok([nueva, corregida].every((m) => m.html.includes("mayo 2027") && m.html.includes("a=1&amp;b=2") && !/undefined|null|NaN/.test(m.html)), "el mail de escala nueva sale con huecos");
}

const id = "3f1c2a9e-8b7d-4e6f-a1b2-c3d4e5f60718";
const ref = referencia("planilla-uocra", "anual", id);
ok(esReferenciaSuscripcion(ref) && idDeReferencia(ref) === id, "la referencia no se lee de vuelta");
ok(idDeReferencia("planilla-uocra:abc") === null && !esReferenciaSuscripcion("planilla-uocra:abc"), "una referencia de pago suelto pasa por suscripción");
ok(idDeReferencia("suscripcion:x:mensual:no-uuid") === null, "acepta un id que no es uuid");

const t = nuevoToken();
ok(t.length >= 32, "token corto");
ok(tokenValido({ token: t }, t) && !tokenValido({ token: t }, t.slice(0, -1) + "x") && !tokenValido({ token: t }, ""), "token mal validado");

const base = { estado: "activa", activada_at: "2026-12-01T00:00:00Z", proximo_cobro_at: null } as unknown as Suscripcion;
const ahora = Date.parse("2026-12-10T00:00:00Z");
ok(puedeDescargar(base, ahora), "activa no descarga");
ok(!puedeDescargar({ ...base, estado: "iniciada" }, ahora), "iniciada descarga sin pagar");
ok(puedeDescargar({ ...base, estado: "cancelada", proximo_cobro_at: "2026-12-31T00:00:00Z" }, ahora), "cancelada pierde el mes pagado");
ok(!puedeDescargar({ ...base, estado: "cancelada", proximo_cobro_at: "2026-12-05T00:00:00Z" }, ahora), "cancelada vencida sigue descargando");
ok(!puedeDescargar({ ...base, estado: "cancelada", activada_at: null, proximo_cobro_at: "2026-12-31T00:00:00Z" }, ahora), "cancelada sin pagar descarga");

ok(pagadoHasta("2026-12-15T13:00:00.000Z", "mensual") === "2027-01-15T13:00:00.000Z", "mensual no cubre un mes");
ok(pagadoHasta("2026-12-15T13:00:00.000Z", "anual") === "2027-12-15T13:00:00.000Z", "anual no cubre un año");

if (fallas) {
  console.error(`check_suscripcion: ${fallas} falla(s)`);
  process.exit(1);
}
console.log("check_suscripcion: OK");
