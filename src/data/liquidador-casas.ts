// El liquidador mensual de casas particulares: producto por suscripción para quien emplea.
//
// PRECIO (1/12/2026): salió de un panel de 20 compradores simulados armado con el perfil real de quien
// compra la planilla de casas particulares (3 de las ventas de octubre y noviembre, familias que pagan de su
// bolsillo). Rango aceptable de Van Westendorp: $1.518 a $6.524; punto de indiferencia: $2.997. A $4.900
// compraban 2 de 20 y la objeción de precio venía atada a «ARCA da el recibo gratis». $2.990 queda en el
// punto de indiferencia y por debajo de la planilla suelta ($9.900 = tres meses). Detalle y objeciones en
// docs/decisiones/liquidador-casas.md. Cambiar el precio acá no cambia las suscripciones ya creadas en MP.

export const LIQUIDADOR = {
  slug: "liquidador-casas",
  titulo: "Liquidador de sueldo de casas particulares",
  ruta: "/liquidador-casas-particulares",
  rutaPanel: "/liquidador-casas-particulares/panel",
  precioMensual: 2990,
  moneda: "ARS",
} as const;

/**
 * Vencimiento de aportes, contribuciones y ART: día 10 del mes siguiente al trabajado; si es inhábil, pasa
 * al primer día hábil siguiente. Fuente: argentina.gob.ar/servicio/pagar-aportes-y-contribuciones-de-casas-particulares
 * (consultado el 1/12/2026).
 */
export const VENCIMIENTO_APORTES = {
  dia: 10,
  fuente: "https://www.argentina.gob.ar/servicio/pagar-aportes-y-contribuciones-de-casas-particulares",
  consultadoEl: "2026-12-01",
} as const;
