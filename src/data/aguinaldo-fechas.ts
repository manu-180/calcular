// Fechas de pago del medio aguinaldo (SAC 2ª cuota) 2026, por jurisdicción.
// Cada fila lleva su fuente y su estado. "oficial" = sitio del gobierno u organismo público;
// "anunciada" = medios de diciembre 2026 citando el anuncio; "sin-anuncio" = no se encontró al 15/12.
// Trampa: las notas de diciembre de 2024 y 2025 siguen rankeando con días parecidos (San Juan
// "sábado 21" es de 2024, Entre Ríos y Catamarca "20" son de 2025). Mirar el año de la nota antes
// de cargar una fecha.

export const FECHAS_ACTUALIZADO_EL = "15 de diciembre de 2026";

/** A qué cuota corresponden los cronogramas de ANSES y de las provincias de este archivo. */
export const CRONOGRAMAS_DE = { anio: 2026, mes: "diciembre" } as const;

// Privados: art. 122 LCT (texto Ley 27.073) + 4 días hábiles (art. 128): lun 21, mar 22, mié 23 y
// jue 24 son hábiles.
export const PRIVADOS_2026 = {
  vencimientoLegal: "viernes 18 de diciembre de 2026",
  topeConTolerancia: "jueves 24 de diciembre de 2026",
};

// ANSES: el SAC se acredita con la mensualidad de diciembre, por terminación de DNI. Calendario
// cotejado en Infobae (30/11 y 1/12) y A24 (10/12): las tres coinciden.
// Mínima: $453.796,70 + SAC $226.898,35 + bono $70.000 (Decreto 1432/2026) = $750.695,05 brutos.
export const ANSES_2026 = {
  fuenteUrl:
    "https://www.infobae.com/economia/2026/12/01/cuando-cobran-jubilados-y-pensionados-de-anses-en-diciembre-2026-con-aguinaldo-y-bono/",
  minimas: [
    ["DNI terminados en 0", "9 de diciembre"],
    ["DNI terminados en 1", "10 de diciembre"],
    ["DNI terminados en 2", "11 de diciembre"],
    ["DNI terminados en 3", "14 de diciembre"],
    ["DNI terminados en 4, 5 y 6", "15 de diciembre"],
    ["DNI terminados en 7, 8 y 9", "16 de diciembre"],
  ],
  superiores: [
    ["DNI terminados en 0 y 1", "17 de diciembre"],
    ["DNI terminados en 2 y 3", "18 de diciembre"],
    ["DNI terminados en 4 y 5", "21 de diciembre"],
    ["DNI terminados en 6 y 7", "22 de diciembre"],
    ["DNI terminados en 8 y 9", "23 de diciembre"],
  ],
  minima: "$453.797",
  sacMinima: "$226.898",
  bono: "$70.000",
  totalMinima: "$750.695",
  netoMinima: "$730.274",
};

export type EstadoFecha = "oficial" | "anunciada" | "sin-anuncio";

export type FechaJurisdiccion = {
  jurisdiccion: string;
  fecha: string;
  estado: EstadoFecha;
  fuenteNombre: string;
  fuenteUrl?: string;
};

export const FECHAS_PROVINCIAS_2026: FechaJurisdiccion[] = [
  {
    jurisdiccion: "Córdoba",
    fecha: "miércoles 16 de diciembre (activos y pasivos; estaba previsto para el 22 y se adelantó)",
    estado: "anunciada",
    fuenteNombre: "Cadena 3, citando al gobernador (14/12/2026)",
    fuenteUrl:
      "https://www.cadena3.com/noticia/sociedad/cordoba-adelantara-el-pago-del-aguinaldo-a-los-estatales-para-impulsar-el-consumo-de-fin-de-ano_621766",
  },
  {
    jurisdiccion: "Neuquén",
    fecha: "miércoles 16 de diciembre (estatales, jubilados y pensionados provinciales)",
    estado: "anunciada",
    fuenteNombre: "Diario Río Negro, citando al gobernador",
    fuenteUrl:
      "https://www.rionegro.com.ar/economia/se-acerca-el-aguinaldo-de-diciembre-2026-cuando-le-depositan-a-los-estatales-de-neuquen-y-rio-negro-4834595/",
  },
  {
    jurisdiccion: "Tucumán",
    fecha: "escalonado del 16 al 19 de diciembre (16: Salud e IPV · 17: Seguridad y Administración Central · 18: Judicial, Legislatura y Vialidad · 19: municipios, comunas y escuelas privadas)",
    estado: "anunciada",
    fuenteNombre: "El Monterizo, con el cronograma provincial",
    fuenteUrl:
      "https://elmonterizo.com/aguinaldo-en-el-noa-estas-son-las-fechas-de-pago-para-estatales-de-cuatro-provincias",
  },
  {
    jurisdiccion: "Salta",
    fecha: "jueves 17 de diciembre",
    estado: "anunciada",
    fuenteNombre: "El Destape (10/12/2026)",
    fuenteUrl:
      "https://www.eldestapeweb.com/economia/cuando-cobran-aguinaldo-empleados-publicos-diciembre-2026-provincia-provincia-lista-20261210153920",
  },
  {
    jurisdiccion: "Chaco",
    fecha: "viernes 18 de diciembre (activos y pasivos, en cajeros desde las 21 h)",
    estado: "anunciada",
    fuenteNombre: "El Destape (10/12/2026)",
    fuenteUrl:
      "https://www.eldestapeweb.com/economia/cuando-cobran-aguinaldo-empleados-publicos-diciembre-2026-provincia-provincia-lista-20261210153920",
  },
  {
    jurisdiccion: "Mendoza",
    fecha: "viernes 18 de diciembre (un solo día para todos)",
    estado: "anunciada",
    fuenteNombre: "El Destape (10/12/2026)",
    fuenteUrl:
      "https://www.eldestapeweb.com/economia/cuando-cobran-aguinaldo-empleados-publicos-diciembre-2026-provincia-provincia-lista-20261210153920",
  },
  {
    jurisdiccion: "Chubut",
    fecha: "se deposita el viernes 18 de diciembre y se puede sacar desde el sábado 19",
    estado: "anunciada",
    fuenteNombre: "Cholila Online, citando al gobierno provincial (11/12/2026)",
    fuenteUrl:
      "https://cholilaonline.ar/2026/12/aguinaldo-de-diciembre-en-chubut-fecha-cobro.html",
  },
  {
    jurisdiccion: "Misiones",
    fecha: "sábado 19 de diciembre (activos, jubilados y pensionados)",
    estado: "anunciada",
    fuenteNombre: "Primera Edición, citando al gobernador (11/12/2026)",
    fuenteUrl:
      "https://www.primeraedicion.com.ar/nota/101168331/misiones-aguinaldo-pago-estatales-jubilados-19-diciembre-2026/",
  },
  {
    jurisdiccion: "Río Negro",
    fecha: "sábado 19 de diciembre",
    estado: "anunciada",
    fuenteNombre: "Diario Río Negro, citando al gobernador",
    fuenteUrl:
      "https://www.rionegro.com.ar/economia/se-acerca-el-aguinaldo-de-diciembre-2026-cuando-le-depositan-a-los-estatales-de-neuquen-y-rio-negro-4834595/",
  },
  {
    jurisdiccion: "Buenos Aires (PBA)",
    fecha: "lunes 21 de diciembre",
    estado: "oficial",
    fuenteNombre: "Caja de Policía bonaerense, según el cronograma de la Tesorería provincial",
    fuenteUrl:
      "https://www.cajapolicia.gob.ar/novedades/1968-fecha-de-pago-del-aguinaldo-sac-de-diciembre-2026",
  },
  {
    jurisdiccion: "San Luis",
    fecha: "martes 22 de diciembre",
    estado: "anunciada",
    fuenteNombre: "El Destape (10/12/2026)",
    fuenteUrl:
      "https://www.eldestapeweb.com/economia/cuando-cobran-aguinaldo-empleados-publicos-diciembre-2026-provincia-provincia-lista-20261210153920",
  },
  {
    jurisdiccion: "Santiago del Estero",
    fecha: "martes 22 de diciembre",
    estado: "anunciada",
    fuenteNombre: "El Destape (10/12/2026)",
    fuenteUrl:
      "https://www.eldestapeweb.com/economia/cuando-cobran-aguinaldo-empleados-publicos-diciembre-2026-provincia-provincia-lista-20261210153920",
  },
  {
    jurisdiccion: "Jujuy",
    fecha: "22 y 23 de diciembre",
    estado: "anunciada",
    fuenteNombre: "El Monterizo",
    fuenteUrl:
      "https://elmonterizo.com/aguinaldo-en-el-noa-estas-son-las-fechas-de-pago-para-estatales-de-cuatro-provincias",
  },
  {
    jurisdiccion: "La Pampa",
    fecha: "sin día anunciado (la ley provincial 643 fija como tope el 24 de diciembre)",
    estado: "sin-anuncio",
    fuenteNombre: "Pampa Liberal (11/12/2026)",
    fuenteUrl:
      "https://pampaliberal.com/aguinaldo-la-pampa/",
  },
  { jurisdiccion: "CABA", fecha: "no encontramos el anuncio al 15/12", estado: "sin-anuncio", fuenteNombre: "—" },
  { jurisdiccion: "Catamarca", fecha: "no encontramos el anuncio al 15/12", estado: "sin-anuncio", fuenteNombre: "—" },
  { jurisdiccion: "Corrientes", fecha: "no encontramos el anuncio al 15/12", estado: "sin-anuncio", fuenteNombre: "—" },
  { jurisdiccion: "Entre Ríos", fecha: "no encontramos el anuncio al 15/12", estado: "sin-anuncio", fuenteNombre: "—" },
  { jurisdiccion: "Formosa", fecha: "no encontramos el anuncio al 15/12", estado: "sin-anuncio", fuenteNombre: "—" },
  { jurisdiccion: "La Rioja", fecha: "no encontramos el anuncio al 15/12", estado: "sin-anuncio", fuenteNombre: "—" },
  { jurisdiccion: "Nación (administración pública nacional)", fecha: "no encontramos el anuncio al 15/12", estado: "sin-anuncio", fuenteNombre: "—" },
  { jurisdiccion: "San Juan", fecha: "no encontramos el anuncio al 15/12", estado: "sin-anuncio", fuenteNombre: "—" },
  { jurisdiccion: "Santa Cruz", fecha: "no encontramos el anuncio al 15/12", estado: "sin-anuncio", fuenteNombre: "—" },
  { jurisdiccion: "Santa Fe", fecha: "no encontramos el anuncio al 15/12", estado: "sin-anuncio", fuenteNombre: "—" },
  { jurisdiccion: "Tierra del Fuego", fecha: "no encontramos el anuncio al 15/12", estado: "sin-anuncio", fuenteNombre: "—" },
];
