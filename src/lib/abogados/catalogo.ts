export const SOURCE = "lead-abogado";
// El embudo de la plata (vio /abogados → tocó el alta → pagó) es el del estudio: lo lee ca_panel_ingresos.
// La tarjeta del trabajador mide su propio embudo con otro producto para no mezclarlos.
export const PRODUCTO_EVENTO = "lead-abogado";
export const PRODUCTO_PEDIDO = "pedido-abogado";

// Cambiar el texto del consentimiento o de las condiciones exige subir la versión: la base guarda cuál
// aceptó cada persona y cada estudio.
export const CONSENTIMIENTO_VERSION = "2026-12-01";
export const TERMINOS_VERSION = "2026-12-01";

export const TEXTO_CONSENTIMIENTO =
  "Acepto que calcular.ar le pase mi nombre, WhatsApp, provincia, tipo de caso y el monto calculado a un estudio de abogados de mi provincia para que me contacte por mi caso.";

export type Zona = "a" | "b";

export const PROVINCIAS = [
  { slug: "caba", nombre: "Ciudad de Buenos Aires", zona: "a" },
  { slug: "buenos-aires", nombre: "Provincia de Buenos Aires", zona: "a" },
  { slug: "catamarca", nombre: "Catamarca", zona: "b" },
  { slug: "chaco", nombre: "Chaco", zona: "b" },
  { slug: "chubut", nombre: "Chubut", zona: "b" },
  { slug: "cordoba", nombre: "Córdoba", zona: "b" },
  { slug: "corrientes", nombre: "Corrientes", zona: "b" },
  { slug: "entre-rios", nombre: "Entre Ríos", zona: "b" },
  { slug: "formosa", nombre: "Formosa", zona: "b" },
  { slug: "jujuy", nombre: "Jujuy", zona: "b" },
  { slug: "la-pampa", nombre: "La Pampa", zona: "b" },
  { slug: "la-rioja", nombre: "La Rioja", zona: "b" },
  { slug: "mendoza", nombre: "Mendoza", zona: "b" },
  { slug: "misiones", nombre: "Misiones", zona: "b" },
  { slug: "neuquen", nombre: "Neuquén", zona: "b" },
  { slug: "rio-negro", nombre: "Río Negro", zona: "b" },
  { slug: "salta", nombre: "Salta", zona: "b" },
  { slug: "san-juan", nombre: "San Juan", zona: "b" },
  { slug: "san-luis", nombre: "San Luis", zona: "b" },
  { slug: "santa-cruz", nombre: "Santa Cruz", zona: "b" },
  { slug: "santa-fe", nombre: "Santa Fe", zona: "b" },
  { slug: "santiago-del-estero", nombre: "Santiago del Estero", zona: "b" },
  { slug: "tierra-del-fuego", nombre: "Tierra del Fuego", zona: "b" },
  { slug: "tucuman", nombre: "Tucumán", zona: "b" },
] as const satisfies readonly { slug: string; nombre: string; zona: Zona }[];

export type ProvinciaSlug = (typeof PROVINCIAS)[number]["slug"];

export function provincia(slug: unknown) {
  return PROVINCIAS.find((p) => p.slug === slug) ?? null;
}

export const TIPOS_CASO = [
  { slug: "despido-sin-causa", nombre: "Me despidieron sin causa" },
  { slug: "despido-con-causa", nombre: "Me despidieron con causa" },
  { slug: "despido-indirecto", nombre: "Quiero considerarme despedido" },
  { slug: "trabajo-no-registrado", nombre: "Trabajo en negro o mal registrado" },
  { slug: "liquidacion-impaga", nombre: "No me pagan la liquidación final" },
  { slug: "accidente-o-enfermedad", nombre: "Accidente o enfermedad del trabajo" },
  { slug: "otro", nombre: "Otro problema laboral" },
] as const;

export type TipoCaso = (typeof TIPOS_CASO)[number]["slug"];

export function tipoCaso(slug: unknown) {
  return TIPOS_CASO.find((t) => t.slug === slug) ?? null;
}

// Precio fijo por mes, independiente de cuántos pedidos lleguen o de si el caso se cierra: cobrar por
// contacto o por resultado haría de calcular.ar un «corredor» (art. 17 del Código de Ética del CPACF).
// Números del panel de founder-pricing del 1/12/2026: docs/decisiones/abogados.md.
// La cifra «visitas a despido en 30 días» de /abogados y la de la invitación a estudios salen de acá:
// si difieren, el estudio que abre el link ve un número distinto al del mail.
export const RUTAS_DESPIDO = [
  "/indemnizacion",
  "/despido-de-delegado-gremial",
  "/despido-trabajador-rural",
  "/despido-plazo-fijo",
  "/despido-empleada-domestica",
  "/periodo-de-prueba",
  "/renuncia",
];

export const PRECIO_MENSUAL: Record<Zona, number> = { a: 35000, b: 20000 };
export const PRECIO_PRIMER_MES = 15000;
export const DIAS_PERIODO = 30;
export const DIAS_GRACIA = 5;

export function precioDelMes(zona: Zona, primerMes: boolean): number {
  return primerMes ? PRECIO_PRIMER_MES : PRECIO_MENSUAL[zona];
}

export function soloDigitos(x: unknown, min = 8, max = 15): string | null {
  if (typeof x !== "string") return null;
  let d = x.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  return d.length >= min && d.length <= max ? d : null;
}

/** WhatsApp argentino a formato internacional para wa.me: 11 2345-6789 → 5491123456789. */
export function whatsappInternacional(d: string): string {
  if (d.startsWith("54")) return d.startsWith("549") ? d : `549${d.slice(2).replace(/^0/, "")}`;
  let n = d.replace(/^0/, "");
  n = n.replace(/^(\d{2,4})15(\d{6,8})$/, "$1$2");
  return `549${n}`;
}

export function precioEsperado(precio: number): boolean {
  return precio === PRECIO_PRIMER_MES || Object.values(PRECIO_MENSUAL).includes(precio);
}

/** `external_reference` del cobro: el precio viaja adentro para validar el monto contra lo que se
 *  le ofreció, y no contra lo que el estudio debería pagar hoy (el primer mes cambia al activarse). */
export function referenciaCobro(estudioId: string, precio: number): string {
  return `${SOURCE}:${estudioId}:${precio}`;
}

export function leerReferencia(ref: string | undefined): { estudioId: string; precio: number } | null {
  const m = /^lead-abogado:([0-9a-f-]{36}):(\d{3,9})$/.exec(ref ?? "");
  return m ? { estudioId: m[1], precio: Number(m[2]) } : null;
}
