// Inventario de los datos vivos de calcular.ar: de dónde sale cada uno, cada cuánto se publica, qué
// fuente lo respalda si la principal se cae y si lo carga solo el motor (scripts/datos-vivos/correr.ts)
// o todavía lo carga una persona. Cada fila del semáforo (scripts/vigia/check-datos-vencen.ts) tiene que
// estar acá: lo exige scripts/check_inventario_datos.ts. Regla: .claude/rules/datos-vivos.md.

export interface EntradaInventario {
  clave: string;
  nombre: string;
  organismo: string;
  fuente: string;
  respaldo: string;
  /** Cada cuánto se publica y cuándo, para buscar el dato cerca de su fecha y no todos los días. */
  cadencia: string;
  /** Id del paso de datos-vivos que lo carga solo; null = todavía lo carga una persona. */
  automatico: string | null;
  /** Prefijo del nombre con el que aparece en el semáforo. */
  campo: string;
}

export const INVENTARIO_AR: readonly EntradaInventario[] = [
  { clave: "ipc", nombre: "Inflación (IPC)", campo: "INFLACION_DEFAULT (IPC)", organismo: "INDEC", fuente: "https://apis.datos.gob.ar/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26", respaldo: "https://infra.datos.gob.ar/catalog/sspm/dataset/145/distribution/145.3/download/indice-precios-al-consumidor-nivel-general-base-diciembre-2016-mensual.csv", cadencia: "mensual, a mediados del mes siguiente (calendario del INDEC)", automatico: "ipc" },
  { clave: "canasta-basica", nombre: "Canasta básica CBA/CBT", campo: "Canasta básica CBA/CBT (INDEC)", organismo: "INDEC", fuente: "https://apis.datos.gob.ar/series/api/series/?ids=150.1_CSTA_BARIA_0_D_26", respaldo: "https://www.indec.gob.ar/ftp/cuadros/sociedad/serie_cba_cbt.xls", cadencia: "mensual, junto con el IPC", automatico: "canasta-basica" },
  { clave: "canasta-crianza", nombre: "Canasta de crianza", campo: "Canasta de crianza (INDEC)", organismo: "INDEC", fuente: "https://www.indec.gob.ar/ftp/cuadros/sociedad/serie_canasta_crianza.xlsx", respaldo: "https://www.indec.gob.ar/indec/web/Nivel4-Tema-4-43-173", cadencia: "mensual, junto con el IPC", automatico: "canasta-crianza" },
  { clave: "anses-haberes", nombre: "Haberes, bono y bases imponibles", campo: "Haberes, bono y bases imponibles (ANSES)", organismo: "ANSES", fuente: "https://www.boletinoficial.gob.ar/seccion/primera", respaldo: "https://apis.datos.gob.ar/series/api/series/?ids=58.1_MP_0_M_24", cadencia: "mensual, resolución de movilidad a fin del mes anterior", automatico: "anses" },
  { clave: "anses-asignaciones", nombre: "Asignaciones familiares y AUH", campo: "Asignaciones familiares y AUH (ANSES)", organismo: "ANSES", fuente: "https://www.boletinoficial.gob.ar/seccion/primera", respaldo: "https://www.anses.gob.ar/asignaciones-familiares", cadencia: "mensual, misma resolución que los haberes", automatico: "anses" },
  { clave: "monotributo", nombre: "Escalas del monotributo", campo: "Escalas monotributo", organismo: "ARCA", fuente: "https://www.afip.gob.ar/monotributo/categorias.asp", respaldo: "https://www.arca.gob.ar/monotributo/categorias.asp", cadencia: "semestral: rige en febrero y en agosto, y ARCA publica la tabla a mediados del mes anterior", automatico: "monotributo" },
  { clave: "recategorizacion", nombre: "Ventana de recategorización", campo: "Ventana de recategorización", organismo: "ARCA", fuente: "https://www.afip.gob.ar/monotributo/ayuda/recategorizacion.asp", respaldo: "https://www.boletinoficial.gob.ar/seccion/primera", cadencia: "semestral, enero y julio", automatico: null },
  { clave: "smvm", nombre: "Salario mínimo (SMVM) y desempleo", campo: "Escala del SMVM (prestación por desempleo)", organismo: "Consejo del Salario", fuente: "https://www.boletinoficial.gob.ar/seccion/primera", respaldo: "https://www.argentina.gob.ar/trabajo/consejodelsalario", cadencia: "cuando el Consejo del Salario resuelve (varias veces por año)", automatico: null },
  { clave: "casas-particulares", nombre: "Escala de casas particulares", campo: "Escala de casas particulares (CNTCP)", organismo: "CNTCP", fuente: "https://www.boletinoficial.gob.ar/seccion/primera", respaldo: "https://www.argentina.gob.ar/trabajo/casasparticulares", cadencia: "por acuerdo paritario, varias veces por año", automatico: null },
  { clave: "srt-pisos", nombre: "Pisos de indemnización por accidente de trabajo", campo: "Pisos de la indemnización por accidente de trabajo (SRT)", organismo: "SRT", fuente: "https://www.boletinoficial.gob.ar/seccion/primera", respaldo: "https://www.argentina.gob.ar/srt", cadencia: "semestral, marzo y septiembre", automatico: null },
  { clave: "aportes-casas", nombre: "Aportes de casas particulares", campo: "Aportes de casas particulares (ARCA)", organismo: "ARCA", fuente: "https://www.arca.gob.ar/casasparticulares/aportes-contribuciones-ART/conceptos.asp", respaldo: "https://servicios.infoleg.gob.ar/infolegInternet/anexos/210000-214999/210489/texact.htm", cadencia: "mensual, PDF de ARCA a principio de mes", automatico: "aportes-casas" },
  { clave: "tna", nombre: "Tasa de plazo fijo (TNA)", campo: "TNA_FALLBACK (plazo fijo)", organismo: "BCRA", fuente: "https://api.bcra.gob.ar/estadisticas/v3.0/monetarias", respaldo: "https://www.bcra.gob.ar/PublicacionesEstadisticas/Principales_variables.asp", cadencia: "diaria, días hábiles", automatico: "plazofijo" },
  { clave: "feriados", nombre: "Feriados y días no laborables", campo: "Días no laborables turísticos (Ley 27.399 art. 7)", organismo: "Jefatura de Gabinete", fuente: "https://www.argentina.gob.ar/interior/feriados-nacionales", respaldo: "https://www.boletinoficial.gob.ar/seccion/primera", cadencia: "anual, decreto del año siguiente (segundo semestre)", automatico: null },
  { clave: "vacaciones", nombre: "Temporada de vacaciones", campo: "Temporada de vacaciones (art. 154 LCT)", organismo: "Ley de Contrato de Trabajo", fuente: "https://servicios.infoleg.gob.ar/infolegInternet/anexos/25000-29999/25552/texact.htm", respaldo: "https://www.boletinoficial.gob.ar/seccion/primera", cadencia: "anual: la licencia de cada año se da del 1/10 al 30/4 siguiente", automatico: null },
  { clave: "aguinaldo-fechas", nombre: "Calendario de pago del aguinaldo", campo: "Fechas de pago del aguinaldo", organismo: "ANSES y provincias", fuente: "https://www.anses.gob.ar/calendario-de-pago", respaldo: "https://www.argentina.gob.ar/trabajo/aguinaldo", cadencia: "dos veces por año, junio y diciembre", automatico: null },
  { clave: "dia-comercio", nombre: "Día del Empleado de Comercio", campo: "Día del Empleado de Comercio", organismo: "FAECYS y cámaras", fuente: "https://www.faecys.org.ar/", respaldo: "https://servicios.infoleg.gob.ar/infolegInternet/anexos/160000-164999/161502/norma.htm", cadencia: "circular en septiembre, los años en que el 26/9 cae fin de semana", automatico: null },
  { clave: "precios-indec", nombre: "Precios promedio (horas de trabajo)", campo: "Precios promedio del INDEC", organismo: "INDEC", fuente: "https://www.indec.gob.ar/ftp/cuadros/economia/sh_ipc_precios_promedio.xls", respaldo: "https://apis.datos.gob.ar/series/api/series/?ids=105.1_I2A_2016_M_14", cadencia: "mensual, con el IPC (a mitad de mes)", automatico: "cotidianos" },
  { clave: "nafta", nombre: "Precio de la nafta súper", campo: "Precio de la nafta", organismo: "Secretaría de Energía", fuente: "https://datos.energia.gob.ar/dataset/precios-en-surtidor", respaldo: "https://datos.gob.ar/dataset/precios-en-surtidor", cadencia: "cada estación informa sus cambios; se relee cada 25 días", automatico: "cotidianos" },
  { clave: "convenio-comercio", nombre: "Escalas de Comercio (CCT 130/75)", campo: "Escalas comercio", organismo: "FAECYS", fuente: "https://www.faecys.org.ar/", respaldo: "https://www.boletinoficial.gob.ar/seccion/primera", cadencia: "por acuerdo paritario, varias veces por año", automatico: null },
  { clave: "convenio-uocra", nombre: "Escalas de la construcción (UOCRA)", campo: "Escalas uocra", organismo: "UOCRA", fuente: "https://www.uocra.org/", respaldo: "https://www.boletinoficial.gob.ar/seccion/primera", cadencia: "por acuerdo paritario, varias veces por año", automatico: null },
  { clave: "convenio-camioneros", nombre: "Escalas de Camioneros", campo: "Escalas camioneros", organismo: "Camioneros", fuente: "https://www.camioneros.org.ar/", respaldo: "https://www.boletinoficial.gob.ar/seccion/primera", cadencia: "por acuerdo paritario, varias veces por año", automatico: null },
  { clave: "uma", nombre: "UMA de honorarios", campo: "UMA", organismo: "CSJN", fuente: "https://www.csjn.gov.ar/", respaldo: "https://servicios.infoleg.gob.ar/infolegInternet/verNorma.do?id=305057", cadencia: "cuando la Corte actualiza (varias veces por año)", automatico: "uma" },
  { clave: "ganancias", nombre: "Escalas de Ganancias", campo: "Ganancias", organismo: "ARCA", fuente: "https://www.afip.gob.ar/gananciasYBienes/ganancias/personas-humanas-sucesiones-indivisas/deducciones/", respaldo: "https://www.boletinoficial.gob.ar/seccion/primera", cadencia: "semestral, enero y julio (actualización por IPC)", automatico: null },
];

export function entradaDe(campo: string): EntradaInventario | null {
  return INVENTARIO_AR.find((e) => campo.startsWith(e.campo)) ?? null;
}
