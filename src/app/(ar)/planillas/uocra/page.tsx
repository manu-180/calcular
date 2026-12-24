import type { Metadata } from "next";
import { PlanillaLanding } from "../_producto";
import { hojaUocra } from "@/components/oferta/hojas";
import { datosOferta } from "@/lib/oferta";
import {
  CATEGORIAS_UOCRA,
  MESES_UOCRA,
  UOCRA_FUENTES,
  UOCRA_HORAS_MES_PROMEDIO,
  UOCRA_PROXIMA_PARITARIA,
  ZONAS_UOCRA,
} from "@/data/convenios/uocra";
import { MESES_UOCRA_HISTORICO } from "@/data/convenios/uocra-historico";
import { MESES_UOCRA_577 } from "@/data/convenios/uocra-577";
import { textoProximaParitaria } from "@/lib/convenios";
import { comprobadoEnFuente } from "@/lib/datos-vivos/comprobado";
import { PRODUCTOS } from "@/lib/mp";
import { openGraphDe } from "@/lib/seo";
import { anioAR, hoyAR, periodoDeMes, vigenteEn } from "@/lib/hoy";

export function generateMetadata(): Metadata {
  return {
    title: `Planilla de sueldos UOCRA ${anioAR()} en Excel (CCT 76/75 y 577/10)`,
    description:
      "Excel y Google Sheets para la construcción: jornales de UOCRA por categoría y zona del CCT 76/75 (desde junio 2024) y del CCT 577/10 de obras de redes, liquidación del mes y diferencias salariales. Pago único.",
    alternates: { canonical: "/planillas/uocra" },
    openGraph: openGraphDe({
      ruta: "/planillas/uocra",
      titulo: "Planilla de sueldos UOCRA",
      bajada: "CCT 76/75 y 577/10 · jornales por categoría y zona",
    }),
  };
}

// Caso de la vista previa: Oficial en Zona A (la categoría y la zona más frecuentes), mes
// completo, con asistencia perfecta. Sale del mismo armado que la oferta de la calculadora (motor
// de /convenios/uocra): la previa no puede mostrar un número que la planilla no dé. Quien viene de
// la calculadora ve su propio caso en lugar de éste.
const MESES_ARCHIVO = [...MESES_UOCRA_HISTORICO, ...MESES_UOCRA];
const DESDE = MESES_ARCHIVO[0].etiqueta.toLowerCase();
const DESDE_577 = MESES_UOCRA_577[0].etiqueta.toLowerCase();
const CATEGORIA = CATEGORIAS_UOCRA.find((c) => c.id === "oficial")!;
const ZONA = ZONAS_UOCRA.find((z) => z.id === "a")!;

export default async function PlanillaUocraPage() {
  const mes = vigenteEn(MESES_UOCRA, periodoDeMes);
  const ejemplo = hojaUocra(datosOferta("planilla-uocra").archivo, {
    mesId: mes.id,
    categoriaId: CATEGORIA.id,
    zonaId: ZONA.id,
    horas: UOCRA_HORAS_MES_PROMEDIO,
    asistencia: true,
    aporteSolidario: true,
  })!;
  const comprobadoEl = await comprobadoEnFuente("convenio-uocra", UOCRA_PROXIMA_PARITARIA.comprobadoEl);
  return (
    <PlanillaLanding
      producto={PRODUCTOS["planilla-uocra"]}
      etiquetaConvenio="CCT 76/75 y 577/10 · Construcción (UOCRA)"
      h1={
        <>
          Liquidá sueldos de UOCRA con los jornales oficiales
          <br />
          <span className="text-emerald-600">de las cuatro zonas, ya cargados</span>
        </>
      }
      bajada={`La planilla de Excel y Google Sheets para la construcción. Elegís categoría, zona, mes y horas, y te da el básico, la asistencia perfecta del 20%, la suma no remunerativa y el neto. Y si a alguien lo registraron en una categoría más baja, calcula lo que le deben desde ${DESDE}. Los jornales salen de los acuerdos firmados por UOCRA y CAMARCO, no de un resumen.`}
      respuestaPrimero={
        <p>
          La planilla de sueldos de UOCRA (CCT 76/75) es una hoja de{" "}
          <strong>Excel y Google Sheets</strong> con los jornales oficiales de las{" "}
          <strong>
            {CATEGORIAS_UOCRA.length} categorías y las {ZONAS_UOCRA.length} zonas
          </strong>{" "}
          ya cargados. Elegís categoría, zona, mes y horas trabajadas, y te da el{" "}
          <strong>bruto desglosado y el neto estimado</strong>, con la asistencia perfecta del 20%
          (art. 52) y la suma no remunerativa de ese mes. Trae todas las escalas desde {DESDE} y una
          hoja que calcula las <strong>diferencias salariales</strong> de quien está mal registrado:
          sueldo, no remunerativo, aguinaldo y fondo de cese, mes por mes. Verificamos los valores el{" "}
          {UOCRA_FUENTES.consultadoEl} contra los acuerdos paritarios firmados por UOCRA y CAMARCO.
          Pago único de <strong>$14.900</strong>, con 12 meses de actualizaciones y 7 días
          para pedir la devolución si no te sirve.
        </p>
      }
      convenios={
        <p>
          <strong>Sirve para los dos convenios de UOCRA.</strong> El <strong>CCT 76/75</strong> es el
          de la obra en general: edificios, viviendas, refacciones. El <strong>CCT 577/10</strong> es
          el de las redes de telefonía, internet, cable y datos:{" "}
          <strong>canalización, líneas e instalación y empalme</strong>. Si no sabés cuál es el tuyo, fijate en tu recibo de
          sueldo: el número de convenio figura ahí. El 577/10 tiene su propio liquidador, con los
          jornales de cada rama desde {DESDE_577} y la antigüedad del 0,5% por año que el 76/75 no
          tiene.
        </p>
      }
      previewTitulo={`${CATEGORIA.nombre} · ${ZONA.nombre} · ${mes.etiqueta} · mes completo`}
      previewSubtitulo="Cambiás la categoría, la zona, el mes o las horas y todo lo demás se recalcula solo."
      hoja={ejemplo.hoja}
      calculadoraGratis={{
        href: "/convenios/uocra",
        texto: "Probar la calculadora gratis de UOCRA",
      }}
      hojas={[
        {
          titulo: "Liquidador",
          descripcion:
            "Elegís categoría, zona, mes y horas. Te desglosa jornal, básico del mes, asistencia perfecta, suma no remunerativa, aportes y neto. Incluye el fondo de cese laboral como referencia del costo del empleador.",
        },
        {
          titulo: "Liquidador 577-10",
          descripcion: `Para obras de redes (CCT 577/10). Elegís rama, categoría, zona, mes, horas y años de antigüedad, y te da básico, antigüedad, asistencia perfecta, suma no remunerativa, aportes y neto, con los jornales oficiales de ${MESES_UOCRA_577[0].etiqueta.toLowerCase()} a ${MESES_UOCRA_577.at(-1)!.etiqueta.toLowerCase()}.`,
        },
        {
          titulo: "Diferencias",
          descripcion: `Para el que cobra como ayudante y trabaja de oficial, o al revés: elegís la categoría que le corresponde, la que figura en el recibo y el período desde ${DESDE}. Te da mes por mes lo que se le debe de sueldo y no remunerativo, más el aguinaldo y el fondo de cese. Si tenés los recibos, cargás lo cobrado y queda exacto.`,
        },
        {
          titulo: "Escalas",
          descripcion: `Los jornales por hora de las ${CATEGORIAS_UOCRA.length} categorías en las ${ZONAS_UOCRA.length} zonas, mes por mes desde ${DESDE}, más el sueldo mensual del sereno y la suma no remunerativa de cada combinación. ${CATEGORIAS_UOCRA.length * ZONAS_UOCRA.length * MESES_ARCHIVO.length * 2} valores oficiales.`,
        },
        {
          titulo: "Fuentes",
          descripcion:
            "El link a cada acuerdo paritario firmado, el texto de los CCT 76/75 y 577/10, la Ley 22.250 y las disposiciones de homologación, con la fecha en que se verificó cada uno.",
        },
        {
          titulo: "Instrucciones",
          descripcion:
            "Cómo usarla en tres minutos, más las trampas del convenio: por qué en la construcción no hay antigüedad, qué es el fondo de cese y por qué agosto de 2026 no tiene suma no remunerativa.",
        },
      ]}
      fuente={{
        nombre: UOCRA_FUENTES.acuerdoTramo4.nombre,
        url: UOCRA_FUENTES.acuerdoTramo4.url,
        verificadoEl: UOCRA_FUENTES.consultadoEl,
        cobertura: `Escala oficial cargada hasta ${MESES_UOCRA.at(-1)!.etiqueta.toLowerCase()}`,
      }}
      actualizacion={`En la construcción las escalas se renegocian por tramos, así que la tabla cambia varias veces al año. ${textoProximaParitaria(UOCRA_PROXIMA_PARITARIA, hoyAR(), comprobadoEl)} Cuando se firme y se publique el anexo con las tablas, las cargamos, regeneramos la planilla y te llega la versión nueva por mail, sin costo.`}
      faqs={[
        {
          q: "¿Sirve si mi convenio es el CCT 577/10?",
          a: `Sí. Si trabajás en obras de redes de telefonía, internet o cable (canalización, líneas e instalación o empalme), tu convenio es el 577/10 y la planilla trae una hoja para liquidarlo, con los jornales de las tres ramas, las cuatro categorías y las cuatro zonas desde ${DESDE_577}. Los sacamos del anexo de tablas que UOCRA firma para el 577/10 en cada acuerdo, no del 76/75 con un porcentaje encima. La hoja de diferencias salariales, por ahora, es solo del 76/75.`,
        },
        {
          q: "¿Cómo la recibo?",
          a: "Apenas MercadoPago confirma el pago te llega un mail con el enlace de descarga. Es inmediato. Guardá ese mail: el enlace es permanente y siempre te baja la última versión, así que también es por ahí que te llegan las actualizaciones.",
        },
        {
          q: "¿Qué tiene la planilla que no tenga la calculadora gratis?",
          a: "La calculadora resuelve un caso por vez y no guarda nada. La planilla queda en tu computadora: cambiás categoría, zona y horas para cada trabajador y tenés su liquidación, con el fondo de cese que te toca depositar como empleador y los jornales de todos los tramos. Cuando se firma el tramo siguiente, te llega actualizada sin pagar de nuevo.",
        },
        {
          q: "¿Viene con mis datos o la tengo que completar?",
          a: "Si hiciste tu cuenta en la calculadora del sitio en los últimos 7 días, desde este mismo navegador, la planilla te llega con esos datos ya cargados en las celdas amarillas. Si no, viene con un ejemplo y la completás en un minuto: son desplegables.",
        },
        {
          q: "¿Trae las cuatro zonas o solo la mía?",
          a: `Las cuatro: Zona A, Zona B, Zona C y Zona C Austral, con el adicional por zona desfavorable ya incluido en cada jornal. Si liquidás obras en más de una provincia, cambiás el desplegable y listo.`,
        },
        {
          q: "¿Sirve para reclamar diferencias salariales?",
          a: `Sí, para eso está la hoja «Diferencias». Si un trabajador figura como ayudante o medio oficial y hace tareas de oficial, elegís las dos categorías, la zona y desde cuándo, y la planilla calcula lo que se le debe con las escalas oficiales de cada mes desde ${DESDE}: sueldo, suma no remunerativa, aguinaldo y fondo de cese. No suma intereses ni multas: eso lo define el abogado o el juzgado, pero le llevás la cuenta hecha y con las fuentes.`,
        },
        {
          q: "¿Incluye al sereno?",
          a: "Sí. El sereno es la única categoría con sueldo mensual fijo (art. 12 del CCT, jornada de vigilancia de 12 horas): la planilla lo detecta sola y no le multiplica las horas. Su suma no remunerativa es la misma que la del ayudante.",
        },
        {
          q: "¿Por qué agosto de 2026 aparece sin suma no remunerativa?",
          a: "Porque el acuerdo del 19/5/2026 la absorbió al jornal en ese tramo: el jornal salta alrededor de 9,1% de una vez y todo pasa a ser remunerativo. El cero es el dato correcto, no un faltante, y tiene impacto real en aportes, aguinaldo, vacaciones y fondo de cese.",
        },
        {
          q: "¿Calcula la antigüedad?",
          a: "Depende del convenio. El CCT 76/75 no tiene adicional por antigüedad: el régimen de la construcción (Ley 22.250) lo reemplaza por el fondo de cese laboral, que aparece en la planilla como referencia del costo del empleador (12% el primer año, 8% después). El CCT 577/10 sí la paga: 0,5% del jornal básico por cada año con el mismo empleador, y el liquidador del 577/10 la calcula.",
        },
        {
          q: "¿Los números son los mismos que los de la calculadora gratis del sitio?",
          a: "Sí. La planilla sale de los mismos datos que usa la calculadora de calcular.ar/convenios/uocra. Antes de publicar, una verificación automática compara las dos en 800 casos (todas las categorías, zonas, meses y combinaciones de asistencia y aporte solidario). Si alguna vez no coinciden, escribinos: es un error nuestro.",
        },
        {
          q: "¿Y si la compro y no me sirve?",
          a: "Tenés 7 días para pedirnos la devolución. Respondés el mail de la entrega y te devolvemos los $14.900 por MercadoPago. No hace falta que expliques nada.",
        },
        {
          q: "¿Reemplaza a un contador o al IERIC?",
          a: "No. Es una herramienta de cálculo y de control: te dice qué debería dar la liquidación con los jornales oficiales. Los recibos, las cargas sociales y el registro en el IERIC siguen siendo trabajo del contador o del estudio.",
        },
      ]}
      relacionadas={[
        { href: "/convenios/uocra", texto: "Calculadora de sueldo UOCRA" },
        { href: "/sueldo-neto/construccion", texto: "Sueldo neto en la construcción" },
        { href: "/aguinaldo", texto: "Calculadora de aguinaldo" },
        { href: "/horas-extras", texto: "Calculadora de horas extras" },
        { href: "/vacaciones", texto: "Calculadora de vacaciones" },
      ]}
    />
  );
}
