// Smoke en vivo contra calcular.ar y calcularya.com después de cada deploy de producción: no alcanza con que las
// páginas respondan 200 — tienen que mostrar EL DATO VIGENTE. Un build viejo servido por caché, un
// alias que no se movió o una página que quedó anclada en otro mes pasan un chequeo de status y no
// pasan este.
//
// Lo corre .github/workflows/post-deploy.yml cuando Vercel avisa que terminó un deploy de producción, y
// ci.yml contra el build del PR.
// USO: npx -y tsx scripts/datos-vivos/smoke.ts [--base http://localhost:3000]

import { prestacionesVigentes, bonoVigente } from "../../src/data/prestaciones";
import { asignacionesVigentes } from "../../src/data/asignaciones";
import { MESES_UOCRA } from "../../src/data/convenios/uocra";
import { periodoDeMes, vigenteEn } from "../../src/lib/hoy";

const i = process.argv.indexOf("--base");
const BASE = (i > 0 ? process.argv[i + 1] : "https://calcular.ar").replace(/\/$/, "");
// Un build suelto sirve los dos sitios desde el mismo servidor y los distingue por el Host.
const INTL = "calcularya.com";
const BASE_INTL = i > 0 ? BASE : `https://${INTL}`;

const miles = (n: number) => Math.round(n).toLocaleString("es-AR");

type Caso = { ruta: string; debeContener?: string[] };

const UOCRA = vigenteEn(MESES_UOCRA, periodoDeMes);
/** Slug del producto cuya oferta se comprueba en vivo. Escrito, no importado de src/lib/mp: ese
 *  módulo lee el .xlsx del disco y este script corre contra producción, sin el repo entero. */
const SOCIEDADES = "planilla-ganancias-sociedades";
const JUBILADOS = "planilla-ganancias-jubilados";
const MI_SUELDO = "planilla-mi-sueldo";

const CASOS: Caso[] = [
  { ruta: "/" },
  // Las cinco calculadoras del empleado venden la Planilla Mi Sueldo, y desde el 15/11/2026 la
  // oferta se pinta aunque la persona no haya cargado nada: el marcador tiene que estar en el HTML
  // del server. Si alguien la vuelve a condicionar al dato cargado, la mayoría de las visitas deja
  // de verla, `vista_oferta` deja de medirse (el observador de rastreo.ts barre `[data-oferta]` al
  // cargar y a los 2,5 s, nunca después) y esto se pone en rojo en el primer deploy.
  { ruta: "/sueldo-neto", debeContener: [`data-oferta="${MI_SUELDO}"`] },
  { ruta: "/monotributo" },
  { ruta: "/aguinaldo", debeContener: [`data-oferta="${MI_SUELDO}"`] },
  { ruta: "/salario-minimo", debeContener: [`data-oferta="${MI_SUELDO}"`] },
  // /canasta-basica se sumó el 12/12/2026 (el panel: 52 usos por mes y ningún producto). Es la
  // única de las seis que NO conoce el sueldo de la persona: monta la oferta siempre en versión
  // corta, así que el marcador tiene que estar en el HTML del server sí o sí. Es también lo único
  // que el contenedor de una sesión de Kairo no puede comprobar —la política de red no llega a
  // calcular.ar—: si la oferta se cae de producción, esto abre el issue solo.
  { ruta: "/canasta-basica", debeContener: [`data-oferta="${MI_SUELDO}"`] },
  { ruta: "/descuentos-del-sueldo", debeContener: [`data-oferta="${MI_SUELDO}"`] },
  { ruta: "/planillas" },
  // Que /desempleo siga ofreciendo el informe de liquidación final. Es lo único que el
  // contenedor de una sesión de Kairo no puede comprobar (la política de red no llega a
  // calcular.ar): si la oferta se cae de producción, esto abre el issue solo.
  { ruta: "/desempleo", debeContener: ['data-oferta="informe-indemnizacion"'] },
  // Lo mismo en /renuncia, y acá el marcador prueba dos cosas: que la oferta sigue en producción y
  // que sigue pintándose con los valores con los que ARRANCA la calculadora. Si alguien cambia esos
  // valores por otros que no dan resultado, la oferta se va del HTML del server, el observador de
  // rastreo.ts deja de medir `vista_oferta` y la página vuelve a figurar como que no vende.
  { ruta: "/renuncia", debeContener: ['data-oferta="informe-indemnizacion"'] },
  // Y en /indemnizacion-por-fallecimiento, que es el caso que estrenó la trampa: entre el 5/12/2026
  // y ese mismo día la oferta existía pero colgaba de `resultado && datosCompra`, o sea que no
  // estaba en el HTML del server y la página figuraba como que no vendía nada. Si alguien la vuelve
  // a condicionar al resultado, esto lo dice al deploy siguiente.
  { ruta: "/indemnizacion-por-fallecimiento", debeContener: ['data-oferta="informe-indemnizacion"'] },
  { ruta: "/sitemap.xml", debeContener: ["<loc>"] },
  { ruta: "/jubilacion", debeContener: [prestacionesVigentes().resolucion.replace("Resolución ANSES ", ""), bonoVigente().norma, miles(prestacionesVigentes().haberMinimo)] },
  { ruta: "/asignaciones-familiares", debeContener: [asignacionesVigentes().resolucion.replace("Resolución ANSES ", ""), miles(asignacionesVigentes().universales.hijo.general), `data-oferta="${MI_SUELDO}"`] },
  { ruta: "/convenios/uocra", debeContener: [UOCRA.etiqueta.toLowerCase(), miles(UOCRA.jornales.oficial.a)] },
  // La oferta de una página que vende puede dejar de pintarse sin que nada dé 404: el CTA vive en
  // un componente de cliente y basta con que su rama deje de cumplirse. Se chequea el marcador del
  // producto, no un texto de copy, para que un cambio de redacción no ponga esto en rojo.
  { ruta: "/ganancias-sociedades", debeContener: [`data-oferta="${SOCIEDADES}"`] },
  { ruta: "/planillas/ganancias-sociedades", debeContener: [`data-producto="${SOCIEDADES}"`] },
  // Lo mismo para /despido-de-delegado-gremial. Acá la oferta se pinta aunque la persona no haya
  // cargado nada, así que el marcador tiene que estar en el HTML del server: si alguien la vuelve
  // a condicionar al resultado de la calculadora, la mayoría de las visitas deja de verla y esto
  // se pone en rojo en el primer deploy.
  { ruta: "/despido-de-delegado-gremial", debeContener: ['data-oferta="informe-indemnizacion"'] },
  // En /ganancias-jubilados la oferta sólo se pinta si con el haber que la calculadora trae por
  // defecto hay impuesto: si las deducciones suben y ese haber deja de pagar, la página deja de
  // vender y esto lo dice, que es justo lo que hay que saber.
  { ruta: "/ganancias-jubilados", debeContener: [`data-oferta="${JUBILADOS}"`] },
  { ruta: "/planillas/ganancias-jubilados", debeContener: [`data-producto="${JUBILADOS}"`] },
];

// Una por forma de página: portada, país, calculadora, venta, edición en otro idioma y derecha a izquierda.
const CASOS_INTL: Caso[] = [
  { ruta: "/", debeContener: ["CalcularYa"] },
  { ruta: "/mx", debeContener: ['lang="es-MX"'] },
  { ruta: "/mx/aguinaldo", debeContener: ['lang="es-MX"', 'data-campo="sueldo"', "aria-live"] },
  { ruta: "/mx/planillas/sueldo-y-liquidacion", debeContener: ['lang="es-MX"', "USD"] },
  { ruta: "/ca-fr", debeContener: ['lang="fr-CA"'] },
  { ruta: "/sa", debeContener: ['lang="ar-SA"', 'dir="rtl"'] },
  { ruta: "/sitemap.xml", debeContener: ["<loc>"] },
];

async function traer(url: string, host?: string): Promise<{ status: number; html: string }> {
  for (let intento = 0; intento < 3; intento++) {
    try {
      const r = await fetch(url, { headers: { "cache-control": "no-cache", ...(host ? { host } : {}) }, signal: AbortSignal.timeout(30_000) });
      return { status: r.status, html: (await r.text()).replace(/<!-- -->/g, "") };
    } catch {
      await new Promise((ok) => setTimeout(ok, 3_000));
    }
  }
  return { status: 0, html: "" };
}

async function main(): Promise<void> {
  const fallas: string[] = [];
  const probar = async (c: Caso, base: string, host?: string) => {
    const { status, html } = await traer(`${base}${c.ruta}`, i > 0 ? host : undefined);
    const nombre = `${host ?? ""}${c.ruta}`;
    const faltan = (c.debeContener ?? []).filter((t) => !html.includes(t));
    if (status !== 200) fallas.push(`${nombre}: HTTP ${status}`);
    else if (faltan.length) fallas.push(`${nombre}: no muestra ${faltan.map((f) => `«${f}»`).join(", ")}`);
    console.log(`${status === 200 && !faltan.length ? "✓" : "✗"} ${nombre} (${status})${faltan.length ? ` falta: ${faltan.join(" · ")}` : ""}`);
  };
  for (const c of CASOS) await probar(c, BASE);
  for (const c of CASOS_INTL) await probar(c, BASE_INTL, INTL);
  if (fallas.length) {
    console.error(`\n🔴 Smoke en vivo con ${fallas.length} falla(s):\n- ${fallas.join("\n- ")}`);
    process.exit(1);
  }
  console.log(`\n✓ ${BASE} sirve el dato vigente (${prestacionesVigentes().vigencia}).`);
}

main();
