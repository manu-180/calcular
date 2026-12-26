import type { Metadata } from "next";
import { PlanillaLanding } from "./_producto";
import { CATEGORIAS_COMERCIO, COMERCIO_FUENTES, MESES_COMERCIO } from "@/data/convenios/comercio";
import { hojaComercio } from "@/components/oferta/hojas";
import { datosOferta } from "@/lib/oferta";
import { PRODUCTOS } from "@/lib/mp";
import { openGraphDe } from "@/lib/seo";
import { anioAR, periodoDeMes, vigenteEn } from "@/lib/hoy";

// URL histórica del producto de Comercio. NO se convierte en hub ni se redirige: está en el
// sitemap, tiene tráfico orgánico y es la landing de la campaña de Google Ads (la conversión
// de compra apunta a este embudo). La planilla de UOCRA vive en /planillas/uocra.
export function generateMetadata(): Metadata {
  return {
    title: `Planilla de liquidación de sueldos de Comercio ${anioAR()} en Excel`,
    description:
      "Liquidá sueldos de comercio en Excel o Google Sheets: escala de FAECYS cargada, presentismo, horas extras, feriados y recibo para imprimir. Pago único.",
    alternates: { canonical: "/planillas" },
    openGraph: openGraphDe({
      ruta: "/planillas",
      titulo: "Planilla de liquidación de sueldos Comercio",
      bajada: "CCT 130/75 · liquidación, recibo y escala de FAECYS",
    }),
  };
}

// Caso de la vista previa: Vendedor B (la categoría más frecuente), 5 años, jornada completa,
// con presentismo, en el mes que se liquida hoy. Sale del mismo armado que la oferta de la
// calculadora (motor de /convenios/comercio): la previa no puede mostrar un número que la planilla
// no dé. Quien viene de la calculadora ve su propio caso en lugar de éste.
const CATEGORIA = CATEGORIAS_COMERCIO.find((c) => c.id === "vendedor-b")!;

export default function PlanillasPage() {
  const mes = vigenteEn(MESES_COMERCIO, periodoDeMes);
  const ejemplo = hojaComercio(datosOferta("planilla-comercio").archivo, {
    mesId: mes.id,
    categoriaId: CATEGORIA.id,
    anios: 5,
    jornadaId: "8",
    presentismo: true,
  })!;
  return (
    <PlanillaLanding
      producto={PRODUCTOS["planilla-comercio"]}
      etiquetaConvenio="CCT 130/75 · Empleados de Comercio"
      h1={
        <>
          Liquidá sueldos de Comercio sin volver a buscar la circular
          <br />
          <span className="text-emerald-600">y sin quedarte con la escala vieja</span>
        </>
      }
      bajada="La planilla de Excel y Google Sheets con la escala oficial de FAECYS ya cargada. Elegís categoría, mes y antigüedad, sumás horas extras, feriados o adelantos, y tenés el recibo listo para imprimir. Cuando sale una paritaria nueva, la actualizamos y te llega sin costo."
      respuestaPrimero={
        <p>
          La planilla de sueldos de Empleados de Comercio (CCT 130/75) es una hoja de{" "}
          <strong>Excel y Google Sheets</strong> con la escala oficial de FAECYS ya cargada. Elegís
          categoría, mes, antigüedad y jornada, y te da el <strong>bruto desglosado y el neto</strong>.
          A diferencia de las planillas gratis de internet, usa la circular oficial vigente
          (verificada el {COMERCIO_FUENTES.consultadoEl}) y se{" "}
          <strong>actualiza sin costo con cada paritaria</strong>. Pago único de{" "}
          <strong>$14.900</strong>, con 12 meses de actualizaciones y 7 días para
          pedir la devolución si no te sirve.
        </p>
      }
      previewTitulo={`${CATEGORIA.nombre} · ${mes.etiqueta} · 5 años de antigüedad`}
      previewSubtitulo="Cambiás cualquiera de los datos amarillos y todo lo demás se recalcula solo."
      hoja={ejemplo.hoja}
      calculadoraGratis={{
        href: "/convenios/comercio",
        texto: "Probar la calculadora gratis de Comercio",
      }}
      hojas={[
        {
          titulo: "Liquidación",
          descripcion:
            "El liquidador: elegís categoría, mes, antigüedad y jornada, y te desglosa básico, sumas no remunerativas, antigüedad, presentismo, aportes y neto.",
        },
        {
          titulo: "Novedades",
          descripcion:
            "Lo que cambia todos los meses: horas extras al 50 % y al 100 %, feriados trabajados, faltas, adelantos y otros descuentos. Cargás la cantidad, y el bruto, los aportes y el neto se recalculan.",
        },
        {
          titulo: "Recibo",
          descripcion:
            "El recibo de sueldo del mes para imprimir por duplicado: toma la liquidación con sus novedades y vos completás una sola vez empleador, trabajador, CUIL y legajo.",
        },
        {
          titulo: `Escala ${MESES_COMERCIO.length} meses`,
          descripcion: `Las ${CATEGORIAS_COMERCIO.length} categorías del CCT 130/75 con el básico de cada mes publicado, las sumas no remunerativas y la asignación extraordinaria. Es la tabla que el liquidador consulta.`,
        },
        {
          titulo: "SAC (aguinaldo)",
          descripcion:
            "Aguinaldo bruto y neto proporcional a los días trabajados del semestre. Sirve para quien ingresó o egresó en el medio.",
        },
        {
          titulo: "Changelog",
          descripcion:
            "Qué cambió en cada actualización, cuándo y con qué circular oficial. Podés auditar la planilla vos mismo.",
        },
      ]}
      fuente={{
        nombre: COMERCIO_FUENTES.escalas.nombre,
        url: COMERCIO_FUENTES.escalas.url,
        verificadoEl: COMERCIO_FUENTES.consultadoEl,
        cobertura: `Escala oficial cargada hasta ${MESES_COMERCIO.at(-1)!.etiqueta.toLowerCase()}`,
      }}
      actualizacion="FAECYS publica una circular nueva cada dos o tres meses. Cada vez que sale, cargamos la escala y regeneramos la planilla: con el mismo enlace de tu compra bajás la versión nueva. Los 12 meses de actualizaciones están incluidos en lo que pagás hoy: no hay suscripción ni cobro adicional."
      faqs={[
        {
          q: "¿Cómo la recibo?",
          a: "Apenas MercadoPago confirma el pago te llega un mail con el enlace de descarga. Es inmediato: no hay que esperar a que nadie te la mande a mano. Guardá ese mail, porque el enlace es permanente y siempre te baja la última versión.",
        },
        {
          q: "¿Qué tiene la planilla que no tenga la calculadora gratis?",
          a: "La calculadora resuelve el sueldo del mes y no guarda nada. La planilla suma lo que cambia todos los meses (horas extras, feriados trabajados, faltas, adelantos), arma el recibo para imprimir y trae la hoja de aguinaldo. Queda en tu computadora y funciona sin internet. Y cuando FAECYS publica una escala nueva, te llega actualizada sin pagar de nuevo.",
        },
        {
          q: "¿Liquida horas extras y feriados trabajados?",
          a: "Sí, en la hoja «Novedades». Ponés cuántas horas extras al 50 % y al 100 % hubo, los feriados trabajados, las faltas y los adelantos, y el recibo sale con todo sumado y restado. Las cuentas siguen la Ley de Contrato de Trabajo y el convenio: el presentismo, por ejemplo, también se calcula sobre las extras y los feriados.",
        },
        {
          q: "¿Viene con mis datos o la tengo que completar?",
          a: "Si hiciste tu cuenta en la calculadora del sitio en los últimos 7 días, desde este mismo navegador, la planilla te llega con esos datos ya cargados en las celdas amarillas. Si no, viene con un ejemplo y la completás en un minuto: son desplegables.",
        },
        {
          q: "¿Funciona en Google Sheets o necesito Excel?",
          a: "En los dos. Es un .xlsx común, sin macros: lo abrís en Excel, en Google Sheets (Archivo → Importar) o en LibreOffice, y las fórmulas y los desplegables andan igual. Una vez descargada funciona sin internet.",
        },
        {
          q: "¿Sirve para empleados a tiempo parcial?",
          a: "Sí. Tiene un selector de jornada: completa (8 hs), 6 hs (¾) o media jornada (4 hs). Los básicos, las sumas no remunerativas, la antigüedad y el presentismo se ajustan solos.",
        },
        {
          q: "¿Qué pasa si sale una paritaria nueva la semana que viene?",
          a: "La cargamos y te llega la versión nueva sin costo, al mismo enlace. Por eso la planilla se paga una vez y no todos los meses: seguir las circulares es trabajo nuestro.",
        },
        {
          q: "¿Los números son los mismos que los de la calculadora gratis del sitio?",
          a: "Sí, y es a propósito. La planilla sale de los mismos datos que usa la calculadora de calcular.ar/convenios/comercio, y antes de cada publicación una verificación automática compara las dos en más de mil casos. Si alguna vez no coinciden, escribinos: es un error nuestro y lo corregimos.",
        },
        {
          q: "¿Y si la compro y no me sirve?",
          a: "Tenés 7 días para pedirnos la devolución. Respondés el mail de la entrega y te devolvemos los $14.900 por MercadoPago. No hace falta que expliques nada.",
        },
        {
          q: "¿Reemplaza a un contador?",
          a: "No. Es una herramienta de cálculo y de control: te dice qué debería dar la liquidación. Si liquidás para una empresa o necesitás recibos oficiales, el trabajo del contador matriculado sigue siendo necesario.",
        },
      ]}
      relacionadas={[
        { href: "/convenios/comercio", texto: "Calculadora de sueldo Comercio" },
        { href: "/aguinaldo", texto: "Calculadora de aguinaldo" },
        { href: "/indemnizacion", texto: "Calculadora de indemnización" },
        { href: "/vacaciones", texto: "Calculadora de vacaciones" },
      ]}
    />
  );
}
