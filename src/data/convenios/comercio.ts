// Datos del convenio de Empleados de Comercio (CCT 130/75): escalas abril 2026 a mayo 2027.
// Tres acuerdos (FAECYS + CAC + CAME + UDECA), cada uno reemplaza al anterior desde su primer mes:
// 26/3/2026 (abril a junio), 22/7/2026 (circular ACUERDO 07/2026) y 27/10/2026 (circular ACUERDO
// 10/2026, «Reemplaza escala anterior desde 10/2026», escalas de OCTUBRE/2026 a MAYO/2027).
// REGLA DE ORO: estos datos se verifican SOLO contra circulares oficiales, nunca blogs.
// Evidencia y citas literales: docs/research/2026-06-12-escalas-comercio-uocra-sprint1.md,
// docs/research/2026-07-30-acuerdo-comercio-julio-2026.md y
// docs/research/2026-12-23-acuerdos-comercio-octubre-y-uocra-diciembre.md (repo).

export const COMERCIO_FUENTES = {
  acuerdo: {
    nombre: "Acuerdo paritario 27/10/2026: CCT 130/75 (+5,7% de octubre a diciembre + bono $50.000)",
    url: "https://www.faecys.org.ar/circular-acuerdo-27-octubre-2026/",
  },
  escalas: {
    nombre: "FAECYS: circular ACUERDO 10/2026 con las escalas de octubre/2026 a mayo/2027 (28/10/2026)",
    url: "https://www.faecys.org.ar/circular-escalas-acuerdo-octubre-2026-cct-130/",
  },
  homologacion: {
    nombre: "FAECYS: homologación del acuerdo de octubre de 2026 (3/11/2026)",
    url: "https://www.faecys.org.ar/14433-2/",
  },
  acuerdoJulio: {
    nombre: "Acuerdo paritario 22/7/2026: CCT 130/75 (+5,7% trimestral + bono $50.000)",
    url: "https://www.faecys.org.ar/acuerdo-comercio-23-07-2026-faecys-acordo-un-aumento-del-57-trimestral-y-suma-un-bono-de-50-mil/",
  },
  escalasJulio: {
    nombre: "FAECYS: circular ACUERDO 07/2026 con las escalas de julio/2026 en adelante (28/7/2026)",
    url: "https://www.faecys.org.ar/circular-acuerdo-julio-2026/",
  },
  acuerdoAnterior: {
    nombre: "Acuerdo paritario 26/3/2026: circular FAECYS (escalas abril-junio 2026)",
    url: "https://www.faecys.org.ar/faecys-acuerdo-paritario-cct-130-75-abril-mayo-junio-2026/",
  },
  cct: {
    nombre: "Texto del CCT 130/75 (INACAP, arts. 24, 40 y concordantes)",
    url: "https://institutocap.org.ar/inacap/descargarPDF/convenio",
  },
  consultadoEl: "23 de diciembre de 2026",
};

// La de marzo está verificada por convergencia de fuentes profesionales (el BO no la indexa): citarla
// sin afirmar verificación directa. La de julio se leyó en la disposición publicada por FAECYS. En la de
// octubre el PDF trae el expediente pero no el número de disposición: se cita el expediente.
export const COMERCIO_HOMOLOGACIONES = {
  marzo: "Disposición 550/2026 (Secretaría de Trabajo, 27/4/2026)",
  julio: "Disposición DI-2026-964-APN-DNRYRT#MCH (5/8/2026)",
  octubre: "Homologado, expediente EX-2026-104615077 (comunicado por FAECYS el 3/11/2026)",
};

// Cláusula TERCERO del acuerdo del 27/10/2026: «asumen el compromiso de reunirse en el mes de ENERO de
// 2027». Lo que se firme ahí puede reemplazar los meses de 2027 ya cargados: la escala que llega hasta
// mayo NO significa que no haya nada que revisar.
export const COMERCIO_PROXIMA_PARITARIA = { cuando: "enero de 2027", desdeISO: "2027-01-01", hastaISO: "2027-01-31" };

export type CategoriaComercioId =
  | "maestranza-a"
  | "maestranza-b"
  | "maestranza-c"
  | "administrativo-a"
  | "administrativo-b"
  | "administrativo-c"
  | "administrativo-d"
  | "administrativo-e"
  | "administrativo-f"
  | "cajeros-a"
  | "cajeros-b"
  | "cajeros-c"
  | "auxiliar-a"
  | "auxiliar-b"
  | "auxiliar-c"
  | "auxiliar-especializado-a"
  | "auxiliar-especializado-b"
  | "vendedor-a"
  | "vendedor-b"
  | "vendedor-c"
  | "vendedor-d";

export type CategoriaComercio = {
  id: CategoriaComercioId;
  nombre: string;
  grupo: string;
};

// Nomenclatura textual de la circular FAECYS (la rama general usa "Auxiliar" a secas).
export const CATEGORIAS_COMERCIO: CategoriaComercio[] = [
  { id: "maestranza-a", nombre: "Maestranza A", grupo: "Maestranza y servicios" },
  { id: "maestranza-b", nombre: "Maestranza B", grupo: "Maestranza y servicios" },
  { id: "maestranza-c", nombre: "Maestranza C", grupo: "Maestranza y servicios" },
  { id: "administrativo-a", nombre: "Administrativo A", grupo: "Administrativos" },
  { id: "administrativo-b", nombre: "Administrativo B", grupo: "Administrativos" },
  { id: "administrativo-c", nombre: "Administrativo C", grupo: "Administrativos" },
  { id: "administrativo-d", nombre: "Administrativo D", grupo: "Administrativos" },
  { id: "administrativo-e", nombre: "Administrativo E", grupo: "Administrativos" },
  { id: "administrativo-f", nombre: "Administrativo F", grupo: "Administrativos" },
  { id: "cajeros-a", nombre: "Cajeros A", grupo: "Cajeros" },
  { id: "cajeros-b", nombre: "Cajeros B", grupo: "Cajeros" },
  { id: "cajeros-c", nombre: "Cajeros C", grupo: "Cajeros" },
  { id: "auxiliar-a", nombre: "Auxiliar A", grupo: "Personal auxiliar" },
  { id: "auxiliar-b", nombre: "Auxiliar B", grupo: "Personal auxiliar" },
  { id: "auxiliar-c", nombre: "Auxiliar C", grupo: "Personal auxiliar" },
  {
    id: "auxiliar-especializado-a",
    nombre: "Auxiliar especializado A",
    grupo: "Auxiliares especializados",
  },
  {
    id: "auxiliar-especializado-b",
    nombre: "Auxiliar especializado B",
    grupo: "Auxiliares especializados",
  },
  { id: "vendedor-a", nombre: "Vendedor A", grupo: "Vendedores" },
  { id: "vendedor-b", nombre: "Vendedor B", grupo: "Vendedores" },
  { id: "vendedor-c", nombre: "Vendedor C", grupo: "Vendedores" },
  { id: "vendedor-d", nombre: "Vendedor D", grupo: "Vendedores" },
];

export type MesComercio = {
  id: string; // "junio-2026" (slug de URL)
  etiqueta: string; // "Junio 2026"
  mes: number;
  anio: number;
  /** Día en que se cargó o se corrigió la escala, si fue después de publicada la página o antes de que empiece el mes. */
  cargadoISO?: string;
  // Básico convencional de jornada completa, SIN las sumas no remunerativas.
  basicos: Record<CategoriaComercioId, number>;
  // Total no remunerativo del mes ($40.000 + $60.000 prorrogados + $20.000 nuevos).
  noRemunerativo: number;
  // Bono de $50.000 por única vez en dos cuotas de $25.000: julio y agosto (acuerdo 07/2026, «asignación
  // extraordinaria») y otra vez octubre y noviembre (acuerdo 10/2026, «Suma No Remunerativa Única»).
  // Las dos circulares lo excluyen EXPRESAMENTE de la antigüedad y del presentismo.
  asignacionExtraordinaria?: number;
  // Qué pasó con la escala este mes (para las páginas programáticas).
  cambios: string;
  advertencia?: string;
};

// Composición del no remunerativo abril-junio (cláusula TERCERO del acuerdo 26/3/2026):
// $40.000 + $60.000 prorrogados de los acuerdos 06 y 12/2025 + $20.000 nuevos de
// "recomposición". El acuerdo de marzo preveía incorporarlos al básico en julio, pero el
// acuerdo del 22/7/2026 corrió esa incorporación y el del 27/10/2026 la mantuvo: los $120.000 siguen no
// remunerativos hasta noviembre y se absorben de a $20.000 por mes entre diciembre y mayo de 2027.
export const NO_REM_COMPOSICION = {
  prorrogados: 100_000,
  recomposicion: 20_000,
  total: 120_000,
};

// El bono por única vez de cada acuerdo NO integra la base de antigüedad ni de presentismo (las circulares
// lo dicen textual al pie de cada escala) y, por ser una suma no remunerativa extraordinaria, tampoco
// entra en el aguinaldo. Se paga proporcional a la jornada: la escala de menos de 6 horas lo muestra en
// $18.750 (el 75% de $25.000). El total de cada acuerdo está en COMERCIO_ACUERDOS.

const AVISO_CORRECCION_OCTUBRE =
  "Corregimos esta escala el 23 de diciembre de 2026. Hasta ese día mostrábamos la del acuerdo de julio, que el acuerdo del 27/10/2026 reemplazó desde octubre con básicos más altos. Si calculaste este mes antes de esa fecha, volvé a hacerlo.";

export const MESES_COMERCIO: MesComercio[] = [
  {
    id: "abril-2026",
    etiqueta: "Abril 2026",
    mes: 4,
    anio: 2026,
    noRemunerativo: 120_000,
    cambios:
      "Primer tramo del acuerdo del 26/3/2026: +2% sobre los básicos de marzo (más las sumas no remunerativas a esa fecha). Arranca la suma fija nueva de $20.000, que se suma a los $100.000 prorrogados: $120.000 no remunerativos en total.",
    basicos: {
      "maestranza-a": 1_078_911,
      "maestranza-b": 1_082_029,
      "maestranza-c": 1_092_951,
      "administrativo-a": 1_090_613,
      "administrativo-b": 1_095_298,
      "administrativo-c": 1_099_977,
      "administrativo-d": 1_114_022,
      "administrativo-e": 1_125_724,
      "administrativo-f": 1_142_890,
      "cajeros-a": 1_094_513,
      "cajeros-b": 1_099_977,
      "cajeros-c": 1_106_999,
      "auxiliar-a": 1_094_513,
      "auxiliar-b": 1_102_315,
      "auxiliar-c": 1_128_065,
      "auxiliar-especializado-a": 1_103_879,
      "auxiliar-especializado-b": 1_117_922,
      "vendedor-a": 1_094_513,
      "vendedor-b": 1_117_925,
      "vendedor-c": 1_125_724,
      "vendedor-d": 1_142_890,
    },
  },
  {
    id: "mayo-2026",
    etiqueta: "Mayo 2026",
    mes: 5,
    anio: 2026,
    noRemunerativo: 120_000,
    cambios:
      "Segundo tramo: +1,5% calculado sobre los básicos de marzo más las sumas no remunerativas a esa fecha (no acumulativo). Siguen los $120.000 no remunerativos.",
    basicos: {
      "maestranza-a": 1_096_248,
      "maestranza-b": 1_099_412,
      "maestranza-c": 1_110_495,
      "administrativo-a": 1_108_122,
      "administrativo-b": 1_112_876,
      "administrativo-c": 1_117_623,
      "administrativo-d": 1_131_875,
      "administrativo-e": 1_143_749,
      "administrativo-f": 1_161_167,
      "cajeros-a": 1_112_079,
      "cajeros-b": 1_117_623,
      "cajeros-c": 1_124_749,
      "auxiliar-a": 1_112_079,
      "auxiliar-b": 1_119_996,
      "auxiliar-c": 1_146_125,
      "auxiliar-especializado-a": 1_121_583,
      "auxiliar-especializado-b": 1_135_832,
      "vendedor-a": 1_112_079,
      "vendedor-b": 1_135_835,
      "vendedor-c": 1_143_749,
      "vendedor-d": 1_161_167,
    },
  },
  {
    id: "junio-2026",
    etiqueta: "Junio 2026",
    mes: 6,
    anio: 2026,
    noRemunerativo: 120_000,
    cambios:
      "Tercer y último tramo porcentual del acuerdo: +1,5% sobre la misma base de marzo. Última cuota de los $120.000 no remunerativos: la de junio es la que se incorpora al básico en julio.",
    basicos: {
      "maestranza-a": 1_113_585,
      "maestranza-b": 1_116_794,
      "maestranza-c": 1_128_038,
      "administrativo-a": 1_125_631,
      "administrativo-b": 1_130_454,
      "administrativo-c": 1_135_270,
      "administrativo-d": 1_149_729,
      "administrativo-e": 1_161_775,
      "administrativo-f": 1_179_445,
      "cajeros-a": 1_129_646,
      "cajeros-b": 1_135_270,
      "cajeros-c": 1_142_499,
      "auxiliar-a": 1_129_646,
      "auxiliar-b": 1_137_677,
      "auxiliar-c": 1_164_184,
      "auxiliar-especializado-a": 1_139_287,
      "auxiliar-especializado-b": 1_153_743,
      "vendedor-a": 1_129_646,
      "vendedor-b": 1_153_746,
      "vendedor-c": 1_161_775,
      "vendedor-d": 1_179_445,
    },
  },
  {
    id: "julio-2026",
    etiqueta: "Julio 2026",
    mes: 7,
    anio: 2026,
    noRemunerativo: 120_000,
    asignacionExtraordinaria: 25_000,
    cambios:
      "Primer tramo del acuerdo del 22/7/2026: +1,9% sobre el total de junio (básico + los $120.000 no remunerativos), no acumulativo. Los $120.000 NO se incorporaron al básico en julio como preveía el acuerdo anterior: siguen como suma no remunerativa hasta diciembre. Se suma una asignación extraordinaria de $25.000 por única vez (primera cuota del bono de $50.000).",
    basicos: {
      "maestranza-a": 1_137_023,
      "maestranza-b": 1_140_294,
      "maestranza-c": 1_151_751,
      "administrativo-a": 1_149_298,
      "administrativo-b": 1_154_212,
      "administrativo-c": 1_159_120,
      "administrativo-d": 1_173_854,
      "administrativo-e": 1_186_128,
      "administrativo-f": 1_204_135,
      "cajeros-a": 1_153_389,
      "cajeros-b": 1_159_120,
      "cajeros-c": 1_166_487,
      "auxiliar-a": 1_153_389,
      "auxiliar-b": 1_161_573,
      "auxiliar-c": 1_188_584,
      "auxiliar-especializado-a": 1_163_214,
      "auxiliar-especializado-b": 1_177_944,
      "vendedor-a": 1_153_389,
      "vendedor-b": 1_177_947,
      "vendedor-c": 1_186_128,
      "vendedor-d": 1_204_135,
    },
  },
  {
    id: "agosto-2026",
    etiqueta: "Agosto 2026",
    mes: 8,
    anio: 2026,
    noRemunerativo: 120_000,
    asignacionExtraordinaria: 25_000,
    cambios:
      "Segundo tramo: +3,8% sobre el mismo total de junio (no acumulativo). Siguen los $120.000 no remunerativos y se paga la segunda y última cuota de $25.000 de la asignación extraordinaria: con esta se completa el bono de $50.000 del acuerdo.",
    basicos: {
      "maestranza-a": 1_160_461,
      "maestranza-b": 1_163_793,
      "maestranza-c": 1_175_464,
      "administrativo-a": 1_172_965,
      "administrativo-b": 1_177_971,
      "administrativo-c": 1_182_970,
      "administrativo-d": 1_197_978,
      "administrativo-e": 1_210_482,
      "administrativo-f": 1_228_824,
      "cajeros-a": 1_177_132,
      "cajeros-b": 1_182_970,
      "cajeros-c": 1_190_474,
      "auxiliar-a": 1_177_132,
      "auxiliar-b": 1_185_469,
      "auxiliar-c": 1_212_983,
      "auxiliar-especializado-a": 1_187_140,
      "auxiliar-especializado-b": 1_202_145,
      "vendedor-a": 1_177_132,
      "vendedor-b": 1_202_148,
      "vendedor-c": 1_210_482,
      "vendedor-d": 1_228_824,
    },
  },
  {
    id: "septiembre-2026",
    etiqueta: "Septiembre 2026",
    mes: 9,
    anio: 2026,
    noRemunerativo: 120_000,
    cambios:
      "Tercer y último tramo: +5,7% sobre el total de junio, el aumento completo del acuerdo. Se termina la asignación extraordinaria (era por única vez, julio y agosto). Los $120.000 no remunerativos siguen sin incorporarse. Esta escala rigió solo en septiembre: el acuerdo del 27/10/2026 la reemplazó desde octubre.",
    basicos: {
      "maestranza-a": 1_183_900,
      "maestranza-b": 1_187_292,
      "maestranza-c": 1_199_176,
      "administrativo-a": 1_196_632,
      "administrativo-b": 1_201_729,
      "administrativo-c": 1_206_821,
      "administrativo-d": 1_222_103,
      "administrativo-e": 1_234_836,
      "administrativo-f": 1_253_514,
      "cajeros-a": 1_200_875,
      "cajeros-b": 1_206_821,
      "cajeros-c": 1_214_462,
      "auxiliar-a": 1_200_875,
      "auxiliar-b": 1_209_365,
      "auxiliar-c": 1_237_383,
      "auxiliar-especializado-a": 1_211_067,
      "auxiliar-especializado-b": 1_226_346,
      "vendedor-a": 1_200_875,
      "vendedor-b": 1_226_349,
      "vendedor-c": 1_234_836,
      "vendedor-d": 1_253_514,
    },
  },
  {
    id: "octubre-2026",
    etiqueta: "Octubre 2026",
    mes: 10,
    anio: 2026,
    cargadoISO: "2026-12-23",
    noRemunerativo: 120_000,
    asignacionExtraordinaria: 25_000,
    cambios:
      "Primer tramo del acuerdo del 27/10/2026: +1,9% sobre el total de septiembre (básico + los $120.000 no remunerativos), no acumulativo. Reemplaza desde octubre la escala del acuerdo de julio. Se suma un pago de $25.000 por única vez: la primera cuota del bono de $50.000.",
    advertencia: AVISO_CORRECCION_OCTUBRE,
    basicos: {
      "maestranza-a": 1_208_674,
      "maestranza-b": 1_212_130,
      "maestranza-c": 1_224_241,
      "administrativo-a": 1_221_648,
      "administrativo-b": 1_226_842,
      "administrativo-c": 1_232_030,
      "administrativo-d": 1_247_603,
      "administrativo-e": 1_260_578,
      "administrativo-f": 1_279_610,
      "cajeros-a": 1_225_972,
      "cajeros-b": 1_232_030,
      "cajeros-c": 1_239_817,
      "auxiliar-a": 1_225_972,
      "auxiliar-b": 1_234_623,
      "auxiliar-c": 1_263_173,
      "auxiliar-especializado-a": 1_236_357,
      "auxiliar-especializado-b": 1_251_927,
      "vendedor-a": 1_225_972,
      "vendedor-b": 1_251_931,
      "vendedor-c": 1_260_578,
      "vendedor-d": 1_279_610,
    },
  },
  {
    id: "noviembre-2026",
    etiqueta: "Noviembre 2026",
    mes: 11,
    anio: 2026,
    cargadoISO: "2026-12-23",
    noRemunerativo: 120_000,
    asignacionExtraordinaria: 25_000,
    cambios:
      "Segundo tramo: +3,8% sobre el mismo total de septiembre (no acumulativo). Siguen los $120.000 no remunerativos y se paga la segunda y última cuota de $25.000 del bono por única vez.",
    advertencia: AVISO_CORRECCION_OCTUBRE,
    basicos: {
      "maestranza-a": 1_233_448,
      "maestranza-b": 1_236_969,
      "maestranza-c": 1_249_305,
      "administrativo-a": 1_246_664,
      "administrativo-b": 1_251_955,
      "administrativo-c": 1_257_240,
      "administrativo-d": 1_273_103,
      "administrativo-e": 1_286_320,
      "administrativo-f": 1_305_707,
      "cajeros-a": 1_251_069,
      "cajeros-b": 1_257_240,
      "cajeros-c": 1_265_171,
      "auxiliar-a": 1_251_069,
      "auxiliar-b": 1_259_881,
      "auxiliar-c": 1_288_963,
      "auxiliar-especializado-a": 1_261_647,
      "auxiliar-especializado-b": 1_277_508,
      "vendedor-a": 1_251_067,
      "vendedor-b": 1_277_511,
      "vendedor-c": 1_286_320,
      "vendedor-d": 1_305_707,
    },
  },
  {
    id: "diciembre-2026",
    etiqueta: "Diciembre 2026",
    mes: 12,
    anio: 2026,
    cargadoISO: "2026-12-23",
    noRemunerativo: 100_000,
    cambios:
      "Tercer y último tramo: +5,7% sobre el total de septiembre, el aumento completo del acuerdo. Arranca además el pase de los no remunerativos al básico: $20.000 pasan al básico y quedan $100.000. Ya no hay bono por única vez.",
    advertencia: AVISO_CORRECCION_OCTUBRE,
    basicos: {
      "maestranza-a": 1_278_222,
      "maestranza-b": 1_281_807,
      "maestranza-c": 1_294_369,
      "administrativo-a": 1_291_680,
      "administrativo-b": 1_297_068,
      "administrativo-c": 1_302_449,
      "administrativo-d": 1_318_603,
      "administrativo-e": 1_332_061,
      "administrativo-f": 1_351_804,
      "cajeros-a": 1_296_165,
      "cajeros-b": 1_302_449,
      "cajeros-c": 1_310_526,
      "auxiliar-a": 1_296_165,
      "auxiliar-b": 1_305_139,
      "auxiliar-c": 1_334_754,
      "auxiliar-especializado-a": 1_306_938,
      "auxiliar-especializado-b": 1_323_088,
      "vendedor-a": 1_296_165,
      "vendedor-b": 1_323_091,
      "vendedor-c": 1_332_061,
      "vendedor-d": 1_351_804,
    },
  },
  {
    id: "enero-2027",
    etiqueta: "Enero 2027",
    mes: 1,
    anio: 2027,
    cargadoISO: "2026-12-23",
    noRemunerativo: 80_000,
    cambios:
      "El total no cambia. Pasan otros $20.000 al básico y quedan $80.000 no remunerativos: sube la parte que descuenta el 17% completo y también la base de vacaciones e indemnización.",
    basicos: {
      "maestranza-a": 1_298_222,
      "maestranza-b": 1_301_807,
      "maestranza-c": 1_314_369,
      "administrativo-a": 1_311_680,
      "administrativo-b": 1_317_068,
      "administrativo-c": 1_322_449,
      "administrativo-d": 1_338_603,
      "administrativo-e": 1_352_061,
      "administrativo-f": 1_371_804,
      "cajeros-a": 1_316_165,
      "cajeros-b": 1_322_449,
      "cajeros-c": 1_330_526,
      "auxiliar-a": 1_316_165,
      "auxiliar-b": 1_325_139,
      "auxiliar-c": 1_354_754,
      "auxiliar-especializado-a": 1_326_938,
      "auxiliar-especializado-b": 1_343_088,
      "vendedor-a": 1_316_165,
      "vendedor-b": 1_343_091,
      "vendedor-c": 1_352_061,
      "vendedor-d": 1_371_804,
    },
  },
  {
    id: "febrero-2027",
    etiqueta: "Febrero 2027",
    mes: 2,
    anio: 2027,
    cargadoISO: "2026-12-23",
    noRemunerativo: 60_000,
    cambios:
      "El total no cambia. Pasan otros $20.000 al básico y quedan $60.000 no remunerativos.",
    basicos: {
      "maestranza-a": 1_318_222,
      "maestranza-b": 1_321_807,
      "maestranza-c": 1_334_369,
      "administrativo-a": 1_331_680,
      "administrativo-b": 1_337_068,
      "administrativo-c": 1_342_449,
      "administrativo-d": 1_358_603,
      "administrativo-e": 1_372_061,
      "administrativo-f": 1_391_804,
      "cajeros-a": 1_336_165,
      "cajeros-b": 1_342_449,
      "cajeros-c": 1_350_526,
      "auxiliar-a": 1_336_165,
      "auxiliar-b": 1_345_139,
      "auxiliar-c": 1_374_754,
      "auxiliar-especializado-a": 1_346_938,
      "auxiliar-especializado-b": 1_363_088,
      "vendedor-a": 1_336_165,
      "vendedor-b": 1_363_091,
      "vendedor-c": 1_372_061,
      "vendedor-d": 1_391_804,
    },
  },
  {
    id: "marzo-2027",
    etiqueta: "Marzo 2027",
    mes: 3,
    anio: 2027,
    cargadoISO: "2026-12-23",
    noRemunerativo: 40_000,
    cambios:
      "El total no cambia. Pasan otros $20.000 al básico y quedan $40.000 no remunerativos.",
    basicos: {
      "maestranza-a": 1_338_222,
      "maestranza-b": 1_341_807,
      "maestranza-c": 1_354_369,
      "administrativo-a": 1_351_680,
      "administrativo-b": 1_357_068,
      "administrativo-c": 1_362_449,
      "administrativo-d": 1_378_603,
      "administrativo-e": 1_392_061,
      "administrativo-f": 1_411_804,
      "cajeros-a": 1_356_165,
      "cajeros-b": 1_362_449,
      "cajeros-c": 1_370_526,
      "auxiliar-a": 1_356_165,
      "auxiliar-b": 1_365_139,
      "auxiliar-c": 1_394_754,
      "auxiliar-especializado-a": 1_366_938,
      "auxiliar-especializado-b": 1_383_088,
      "vendedor-a": 1_356_165,
      "vendedor-b": 1_383_091,
      "vendedor-c": 1_392_061,
      "vendedor-d": 1_411_804,
    },
  },
  {
    id: "abril-2027",
    etiqueta: "Abril 2027",
    mes: 4,
    anio: 2027,
    cargadoISO: "2026-12-23",
    noRemunerativo: 20_000,
    cambios:
      "El total no cambia. Pasan otros $20.000 al básico y quedan los últimos $20.000 no remunerativos.",
    basicos: {
      "maestranza-a": 1_358_222,
      "maestranza-b": 1_361_807,
      "maestranza-c": 1_374_369,
      "administrativo-a": 1_371_680,
      "administrativo-b": 1_377_068,
      "administrativo-c": 1_382_449,
      "administrativo-d": 1_398_603,
      "administrativo-e": 1_412_061,
      "administrativo-f": 1_431_804,
      "cajeros-a": 1_376_165,
      "cajeros-b": 1_382_449,
      "cajeros-c": 1_390_526,
      "auxiliar-a": 1_376_165,
      "auxiliar-b": 1_385_139,
      "auxiliar-c": 1_414_754,
      "auxiliar-especializado-a": 1_386_938,
      "auxiliar-especializado-b": 1_403_088,
      "vendedor-a": 1_376_165,
      "vendedor-b": 1_403_091,
      "vendedor-c": 1_412_061,
      "vendedor-d": 1_431_804,
    },
  },
  {
    id: "mayo-2027",
    etiqueta: "Mayo 2027",
    mes: 5,
    anio: 2027,
    cargadoISO: "2026-12-23",
    noRemunerativo: 0,
    cambios:
      "Termina el pase: los últimos $20.000 van al básico y el no remunerativo llega a cero. El total no cambia y desde ahora todo el sueldo descuenta el 17%.",
    basicos: {
      "maestranza-a": 1_378_222,
      "maestranza-b": 1_381_807,
      "maestranza-c": 1_394_369,
      "administrativo-a": 1_391_680,
      "administrativo-b": 1_397_068,
      "administrativo-c": 1_402_449,
      "administrativo-d": 1_418_603,
      "administrativo-e": 1_432_061,
      "administrativo-f": 1_451_804,
      "cajeros-a": 1_396_165,
      "cajeros-b": 1_402_449,
      "cajeros-c": 1_410_526,
      "auxiliar-a": 1_396_165,
      "auxiliar-b": 1_405_139,
      "auxiliar-c": 1_434_754,
      "auxiliar-especializado-a": 1_406_938,
      "auxiliar-especializado-b": 1_423_088,
      "vendedor-a": 1_396_165,
      "vendedor-b": 1_423_091,
      "vendedor-c": 1_432_061,
      "vendedor-d": 1_451_804,
    },
  },
];

// Cronograma de incorporación de los $120.000 no remunerativos al básico (acuerdo 07/2026).
// El TOTAL del mes no se mueve: lo que cambia es cuánto de ese total es remunerativo.
// Se documenta acá en vez de generar una página por mes porque ninguno de estos meses
// cambia el monto de bolsillo — solo su composición.
export const COMERCIO_INCORPORACION = [
  { etiqueta: "Septiembre a noviembre 2026", noRemunerativo: 120_000 },
  { etiqueta: "Diciembre 2026", noRemunerativo: 100_000 },
  { etiqueta: "Enero 2027", noRemunerativo: 80_000 },
  { etiqueta: "Febrero 2027", noRemunerativo: 60_000 },
  { etiqueta: "Marzo 2027", noRemunerativo: 40_000 },
  { etiqueta: "Abril 2027", noRemunerativo: 20_000 },
  { etiqueta: "Mayo 2027", noRemunerativo: 0 },
] as const;

// Los acuerdos paritarios del año, en orden. Cada uno reemplaza al anterior desde `desde`, aunque la
// circular anterior trajera meses más adelante: el de octubre dejó sin efecto oct-dic de la de julio, y
// darlos por buenos fue el error de ocho semanas que cuida scripts/check_escalas_vigentes.ts. Los tramos
// son % NO acumulativos sobre el total (básico + no remunerativo) de `mesBase`.
export type AcuerdoComercio = {
  id: string;
  firmado: string;
  circular: string;
  desde: string;
  mesBase: string;
  tramos: readonly { mesId: string; etiqueta: string; porcentaje: number }[];
  bono: { total: number; meses: readonly string[] };
  fuentes: readonly { nombre: string; url: string }[];
  homologacion: string;
};

export const COMERCIO_ACUERDOS: readonly AcuerdoComercio[] = [
  {
    id: "2026-07",
    firmado: "22/7/2026",
    circular: "ACUERDO 07/2026",
    desde: "julio-2026",
    mesBase: "junio-2026",
    tramos: [
      { mesId: "julio-2026", etiqueta: "Julio 2026", porcentaje: 1.9 },
      { mesId: "agosto-2026", etiqueta: "Agosto 2026", porcentaje: 3.8 },
      { mesId: "septiembre-2026", etiqueta: "Septiembre 2026", porcentaje: 5.7 },
    ],
    bono: { total: 50_000, meses: ["julio-2026", "agosto-2026"] },
    fuentes: [COMERCIO_FUENTES.escalasJulio, COMERCIO_FUENTES.acuerdoJulio],
    homologacion: COMERCIO_HOMOLOGACIONES.julio,
  },
  {
    id: "2026-10",
    firmado: "27/10/2026",
    circular: "ACUERDO 10/2026",
    desde: "octubre-2026",
    mesBase: "septiembre-2026",
    tramos: [
      { mesId: "octubre-2026", etiqueta: "Octubre 2026", porcentaje: 1.9 },
      { mesId: "noviembre-2026", etiqueta: "Noviembre 2026", porcentaje: 3.8 },
      { mesId: "diciembre-2026", etiqueta: "Diciembre 2026", porcentaje: 5.7 },
    ],
    bono: { total: 50_000, meses: ["octubre-2026", "noviembre-2026"] },
    fuentes: [COMERCIO_FUENTES.escalas, COMERCIO_FUENTES.acuerdo, COMERCIO_FUENTES.homologacion],
    homologacion: COMERCIO_HOMOLOGACIONES.octubre,
  },
];

/** El acuerdo que fija la escala de un mes (undefined: abril a junio de 2026, del acuerdo de marzo). */
export function acuerdoComercioDe(mesId: string): AcuerdoComercio | undefined {
  const i = MESES_COMERCIO.findIndex((m) => m.id === mesId);
  return COMERCIO_ACUERDOS.findLast((a) => MESES_COMERCIO.findIndex((m) => m.id === a.desde) <= i);
}

/** Con qué documentos se respalda la escala de un mes. */
export function respaldoComercioDe(mesId: string): Pick<AcuerdoComercio, "fuentes" | "homologacion"> {
  return (
    acuerdoComercioDe(mesId) ?? {
      fuentes: [COMERCIO_FUENTES.acuerdoAnterior],
      homologacion: COMERCIO_HOMOLOGACIONES.marzo,
    }
  );
}

// Antigüedad (art. 24 CCT 130/75): 1% por año trabajado. La circular FAECYS instruye
// aplicarlo "a las cifras remunerativas y no remunerativas" (textual, al pie de cada escala).
export const COMERCIO_ANTIGUEDAD_POR_ANIO = 0.01;

// Presentismo (art. 40 CCT 130/75): "la doceava parte de la remuneración del mes".
// Se pierde con más de una ausencia injustificada en el mes.
export const COMERCIO_PRESENTISMO_FRACCION = 1 / 12;

// Jornada completa del sector: 8 horas. La proporcionalidad para jornada parcial surge de la
// LCT (arts. 92 ter y 198) y de la cláusula CUARTO del acuerdo (los incrementos y sumas se
// pagan proporcionales a la jornada; la propia escala de menores de 6 hs muestra el 75%).
export const JORNADAS_COMERCIO = [
  { id: "8", etiqueta: "Jornada completa (8 horas)", factor: 1 },
  { id: "6", etiqueta: "Jornada de 6 horas (¾)", factor: 0.75 },
  { id: "4", etiqueta: "Media jornada (4 horas)", factor: 0.5 },
] as const;

export type JornadaComercioId = (typeof JORNADAS_COMERCIO)[number]["id"];

// Aportes del trabajador: 11% jubilación + 3% PAMI + 3% obra social sobre lo remunerativo.
// Las sumas no remunerativas solo aportan a la obra social (OSECAC), por el propio acuerdo.
export const COMERCIO_APORTES_REMUNERATIVO = 0.17;
export const COMERCIO_APORTES_NO_REM = 0.03;
