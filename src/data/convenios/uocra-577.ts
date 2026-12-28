// CCT 577/10 (UOCRA, obras de redes: canalización, líneas e instalación, empalme). Se negocia en la
// misma paritaria que el 76/75: cada acuerdo dice que lo pactado para el 76/75 se aplica al 577/10
// «conforme a las Tablas que se adjuntan como Anexo II». Los jornales de acá salen de esos Anexos II,
// no de aplicar el porcentaje a mano. Abril y mayo: acuerdo del 31/3/2026 (CAMARCO, scan con OCR,
// leído como imagen). Junio a agosto: Anexo II del PDF de UOCRA del segundo tramo (scan sin OCR,
// leído como imagen). Septiembre a noviembre: Anexo II del acuerdo del 21/9/2026 (CAMARCO, CI-067).
// Diciembre a febrero de 2027: Anexo II del acuerdo del 15/12/2026 (CAMARCO, CI-091).
// scripts/check_planilla_uocra_577.ts valida cada tabla contra su propia aritmética (Zona C Austral
// = 2 × básico, Zona B ≈ +11 %, el % del acuerdo igual en las 12 filas de cada mes) y contra valores
// testigo copiados del PDF: un dígito mal leído se pone rojo.

import { MESES_UOCRA, UOCRA_FUENTES, type ZonaUocraId } from "./uocra";

export type RamaUocra577Id = "canalizacion" | "lineas" | "empalme";
export type CategoriaUocra577Id = "oficial-especializado" | "oficial" | "medio-oficial" | "ayudante";

export const RAMAS_UOCRA_577: { id: RamaUocra577Id; nombre: string }[] = [
  { id: "canalizacion", nombre: "Canalización" },
  { id: "lineas", nombre: "Líneas e instalación" },
  { id: "empalme", nombre: "Empalme" },
];

// Art. 12 del CCT 577/10: las cuatro categorías valen para las tres ramas. No hay sereno.
export const CATEGORIAS_UOCRA_577: { id: CategoriaUocra577Id; nombre: string }[] = [
  { id: "oficial-especializado", nombre: "Oficial especializado" },
  { id: "oficial", nombre: "Oficial" },
  { id: "medio-oficial", nombre: "Medio oficial" },
  { id: "ayudante", nombre: "Ayudante" },
];

type PorZona = Record<ZonaUocraId, number>;
type Tabla = Record<CategoriaUocra577Id, PorZona>;

export type MesUocra577 = {
  id: string;
  etiqueta: string;
  mes: number;
  anio: number;
  // «Total» de la tabla oficial por zona (el adicional por zona ya está adentro). Zona A = básico.
  jornales: Record<RamaUocra577Id, Tabla>;
  // El Anexo II repite la suma no remunerativa del 76/75: misma tabla por categoría y zona.
  snr: Record<CategoriaUocra577Id, PorZona>;
};

type Fila = [number, number, number, number];
type Filas = [Fila, Fila, Fila, Fila];
const zonas = ([a, b, c, cAustral]: Fila): PorZona => ({ a, b, c, "c-austral": cAustral });
const tabla = (filas: Filas): Tabla => ({
  "oficial-especializado": zonas(filas[0]),
  oficial: zonas(filas[1]),
  "medio-oficial": zonas(filas[2]),
  ayudante: zonas(filas[3]),
});

function snrDel7675(mesId: string): Record<CategoriaUocra577Id, PorZona> {
  const m = MESES_UOCRA.find((x) => x.id === mesId);
  if (!m) throw new Error(`MESES_UOCRA no tiene ${mesId}`);
  return {
    "oficial-especializado": m.snr["oficial-especializado"],
    oficial: m.snr.oficial,
    "medio-oficial": m.snr["medio-oficial"],
    ayudante: m.snr.ayudante,
  };
}

const MESES_ID: Record<number, string> = {
  1: "enero", 2: "febrero", 3: "marzo", 4: "abril", 5: "mayo", 6: "junio", 7: "julio", 8: "agosto", 9: "septiembre", 10: "octubre", 11: "noviembre",
  12: "diciembre",
};

function armarMes({ mes, anio, jornales }: { mes: number; anio: number; jornales: Record<RamaUocra577Id, Filas> }): MesUocra577 {
  const nombre = MESES_ID[mes];
  const id = `${nombre}-${anio}`;
  return {
    id,
    etiqueta: `${nombre[0].toUpperCase()}${nombre.slice(1)} ${anio}`,
    mes,
    anio,
    jornales: { canalizacion: tabla(jornales.canalizacion), lineas: tabla(jornales.lineas), empalme: tabla(jornales.empalme) },
    snr: snrDel7675(id),
  };
}

// Sólo datos: así un acuerdo nuevo se suma sin tocar código (scripts/gremios/codigo.mjs).
// Por rama, una fila por categoría en el orden de CATEGORIAS_UOCRA_577; en cada fila, las zonas A, B, C y C-Austral.
const TABLAS_UOCRA_577: { mes: number; anio: number; jornales: Record<RamaUocra577Id, Filas> }[] = [
  {
    mes: 4,
    anio: 2026,
    jornales: {
      canalizacion: [[6591, 7314, 10150, 13182], [5385, 5972, 9048, 10772], [4838, 5365, 8514, 9675], [4360, 4839, 8066, 8720]],
      lineas: [[6765, 7507, 10418, 13529], [5509, 6109, 9255, 11018], [4883, 5415, 8593, 9765], [4474, 4965, 8277, 8948]],
      empalme: [[6954, 7717, 10710, 13909], [5673, 6291, 9531, 11347], [5091, 5646, 8959, 10181], [4614, 5121, 8537, 9229]],
    },
  },
  {
    mes: 5,
    anio: 2026,
    jornales: {
      canalizacion: [[6710, 7446, 10333, 13420], [5483, 6080, 9211, 10966], [4925, 5462, 8668, 9850], [4439, 4926, 8212, 8878]],
      lineas: [[6887, 7642, 10606, 13774], [5609, 6220, 9423, 11218], [4971, 5513, 8749, 9942], [4555, 5055, 8426, 9110]],
      empalme: [[7080, 7857, 10904, 14161], [5776, 6405, 9704, 11552], [5183, 5748, 9121, 10365], [4698, 5214, 8691, 9396]],
    },
  },
  {
    mes: 6,
    anio: 2026,
    jornales: {
      canalizacion: [[7310, 8112, 11257, 14620], [5973, 6624, 10035, 11947], [5366, 5951, 9443, 10730], [4836, 5367, 8946, 9672]],
      lineas: [[7503, 8326, 11554, 15006], [6110, 6776, 10265, 12220], [5415, 6006, 9531, 10831], [4962, 5507, 9180, 9924]],
      empalme: [[7713, 8560, 11878, 15427], [6292, 6978, 10571, 12585], [5646, 6262, 9937, 11292], [5118, 5680, 9468, 10236]],
    },
  },
  {
    mes: 7,
    anio: 2026,
    jornales: {
      canalizacion: [[7456, 8274, 11482, 14912], [6093, 6756, 10236, 12186], [5473, 6070, 9632, 10945], [4933, 5474, 9125, 9865]],
      lineas: [[7653, 8492, 11785, 15306], [6232, 6911, 10470, 12465], [5524, 6126, 9722, 11047], [5061, 5617, 9363, 10123]],
      empalme: [[7868, 8731, 12116, 15736], [6418, 7118, 10783, 12837], [5759, 6387, 10136, 11518], [5220, 5793, 9657, 10440]],
    },
  },
  {
    mes: 8,
    anio: 2026,
    jornales: {
      canalizacion: [[8137, 9029, 12530, 16273], [6649, 7373, 11170, 13298], [5972, 6624, 10511, 11944], [5383, 5974, 9958, 10766]],
      lineas: [[8352, 9267, 12861, 16703], [6801, 7542, 11426, 13603], [6028, 6685, 10609, 12056], [5523, 6130, 10218, 11047]],
      empalme: [[8586, 9528, 13222, 17172], [7004, 7767, 11767, 14008], [6285, 6970, 11061, 12569], [5697, 6322, 10539, 11393]],
    },
  },
  {
    mes: 9,
    anio: 2026,
    jornales: {
      canalizacion: [[8291, 9201, 12768, 16583], [6775, 7513, 11382, 13551], [6086, 6750, 10711, 12171], [5485, 6087, 10147, 10970]],
      lineas: [[8510, 9443, 13106, 17020], [6931, 7686, 11643, 13861], [6142, 6812, 10811, 12285], [5628, 6246, 10412, 11257]],
      empalme: [[8749, 9709, 13473, 17498], [7137, 7915, 11991, 14275], [6404, 7103, 11271, 12808], [5805, 6442, 10739, 11610]],
    },
  },
  {
    mes: 10,
    anio: 2026,
    jornales: {
      canalizacion: [[8440, 9367, 12998, 16881], [6897, 7648, 11587, 13795], [6195, 6871, 10904, 12390], [5584, 6197, 10330, 11168]],
      lineas: [[8663, 9613, 13341, 17327], [7055, 7824, 11853, 14111], [6253, 6935, 11005, 12506], [5730, 6359, 10600, 11459]],
      empalme: [[8906, 9883, 13716, 17813], [7266, 8057, 12206, 14531], [6519, 7230, 11474, 13038], [5909, 6558, 10932, 11819]],
    },
  },
  {
    mes: 11,
    anio: 2026,
    jornales: {
      canalizacion: [[8584, 9526, 13219, 17168], [7014, 7778, 11784, 14029], [6301, 6988, 11089, 12601], [5679, 6302, 10506, 11357]],
      lineas: [[8811, 9777, 13568, 17621], [7175, 7957, 12054, 14350], [6359, 7053, 11192, 12719], [5827, 6467, 10780, 11654]],
      empalme: [[9058, 10051, 13949, 18116], [7389, 8194, 12414, 14779], [6630, 7353, 11669, 13260], [6010, 6670, 11118, 12020]],
    },
  },
  {
    mes: 12,
    anio: 2026,
    jornales: {
      canalizacion: [[8756, 9716, 13484, 17511], [7155, 7934, 12020, 14310], [6427, 7128, 11311, 12853], [5792, 6428, 10716, 11585]],
      lineas: [[8987, 9972, 13840, 17974], [7319, 8116, 12295, 14637], [6486, 7194, 11416, 12973], [5943, 6596, 10995, 11887]],
      empalme: [[9239, 10252, 14228, 18478], [7537, 8358, 12662, 15074], [6763, 7500, 11902, 13525], [6130, 6803, 11341, 12260]],
    },
  },
  {
    mes: 1,
    anio: 2027,
    jornales: {
      canalizacion: [[8913, 9891, 13726, 17827], [7283, 8077, 12236, 14567], [6542, 7256, 11515, 13084], [5897, 6544, 10909, 11793]],
      lineas: [[9149, 10152, 14089, 18297], [7450, 8262, 12517, 14901], [6603, 7324, 11622, 13206], [6050, 6715, 11193, 12101]],
      empalme: [[9405, 10437, 14484, 18811], [7673, 8509, 12890, 15345], [6884, 7635, 12116, 13769], [6240, 6925, 11545, 12481]],
    },
  },
  {
    mes: 2,
    anio: 2027,
    jornales: {
      canalizacion: [[9074, 10069, 13973, 18148], [7414, 8222, 12456, 14830], [6660, 7387, 11722, 13320], [6003, 6662, 11105, 12005]],
      lineas: [[9313, 10335, 14342, 18626], [7585, 8411, 12742, 15169], [6722, 7455, 11831, 13444], [6159, 6836, 11395, 12319]],
      empalme: [[9574, 10625, 14745, 19150], [7811, 8662, 13122, 15622], [7008, 7773, 12335, 14017], [6353, 7050, 11753, 12705]],
    },
  },
];

export const MESES_UOCRA_577: MesUocra577[] = TABLAS_UOCRA_577.map(armarMes);

// Art. 13 b): 0,50 % del jornal básico (sin adicional por zona) por año con el mismo empleador.
// Es la diferencia más visible con el 76/75, que no tiene antigüedad.
export const UOCRA_577_ANTIGUEDAD_POR_ANIO = 0.005;

export const UOCRA_577_FUENTES = {
  cct: {
    nombre:
      "Texto del CCT 577/10 (B.O. 5/3/2010): art. 11 asistencia perfecta 20%, art. 12 ramas y categorías, art. 13 antigüedad 0,5% por año, art. 17 jornada de 44 horas. Copia del Consejo Profesional de Ciencias Económicas de Salta",
    url: "https://www.consejosalta.org.ar/boletin/doc/422/nov_nac_convenio_577.doc",
  },
  abrilMayo: {
    nombre: "Acuerdo UOCRA-CAMARCO-FAEC 31/3/2026: Anexo II con las tablas del CCT 577/10 de abril y mayo 2026",
    url: "https://www.camarco.org.ar/wp-content/uploads/2026/04/76.75-31.3.pdf",
  },
  junioAgosto: {
    nombre: "UOCRA: segundo tramo CCT 76/75 y 577/10, Anexo II con las tablas del 577/10 de junio, julio y agosto 2026",
    url: UOCRA_FUENTES.anexoTramo2.url,
  },
  septiembreNoviembre: {
    nombre:
      "Acuerdo UOCRA-CAMARCO-FAEC 21/9/2026: Anexo II con las tablas del CCT 577/10 de septiembre, octubre y noviembre 2026",
    url: UOCRA_FUENTES.acuerdoTramo3.url,
  },
  diciembreFebrero: {
    nombre:
      "Acuerdo UOCRA-CAMARCO-FAEC 15/12/2026: Anexo II con las tablas del CCT 577/10 de diciembre 2026, enero y febrero 2027",
    url: UOCRA_FUENTES.acuerdoTramo4.url,
  },
  consultadoEl: "23 de diciembre de 2026",
};

const UOCRA_577_RESPALDOS = [
  { desde: 202604, fuente: UOCRA_577_FUENTES.abrilMayo },
  { desde: 202606, fuente: UOCRA_577_FUENTES.junioAgosto },
  { desde: 202609, fuente: UOCRA_577_FUENTES.septiembreNoviembre },
  { desde: 202612, fuente: UOCRA_577_FUENTES.diciembreFebrero },
];

export function fuenteUocra577De({ anio, mes }: { anio: number; mes: number }): { nombre: string; url: string } {
  return (UOCRA_577_RESPALDOS.findLast((r) => r.desde <= anio * 100 + mes) ?? UOCRA_577_RESPALDOS[0]).fuente;
}
