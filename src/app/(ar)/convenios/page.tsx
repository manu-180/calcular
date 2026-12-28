import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { RespuestaPrimero } from "@/components/RespuestaPrimero";
import { FuentesOficiales, SelloVerificado } from "@/components/SelloVerificado";
import { COMERCIO_FUENTES, MESES_COMERCIO } from "@/data/convenios/comercio";
import {
  CAMIONEROS_BASE_MAYO,
  MESES_CAMIONEROS,
  basicoCamioneros,
} from "@/data/convenios/camioneros";
import { MESES_UOCRA, respaldoUocraDe } from "@/data/convenios/uocra";
import { formatARS } from "@/lib/formato";
import { anioAR, periodoDeMes, vigenteEn } from "@/lib/hoy";

export function generateMetadata(): Metadata {
  return {
    title: `Escalas salariales ${anioAR()} por convenio colectivo`,
    description:
      `Cuánto se cobra en ${anioAR()} por convenio: Comercio, UOCRA y Camioneros, con calculadora, la escala del mes y la paritaria verificada contra la fuente oficial.`,
    alternates: { canonical: "/convenios" },
    openGraph: {
      images: [
        {
          url: `/og?t=${encodeURIComponent(`Convenios colectivos ${anioAR()}`)}&s=${encodeURIComponent("Escalas salariales verificadas contra la circular oficial")}`,
          width: 1200,
          height: 630,
        },
      ],
    },
  };
}

const faqs = [
  {
    q: "¿Qué es un convenio colectivo de trabajo (CCT)?",
    a: "Es un acuerdo entre el sindicato de una actividad y las cámaras de empresas, aprobado (homologado) por la Secretaría de Trabajo. Fija lo mínimo de ese sector: categorías, sueldos básicos, adicionales, jornada y licencias. Vale para todos los que trabajan en la actividad, estén afiliados al sindicato o no.",
  },
  {
    q: "¿Cómo sé qué convenio me corresponde?",
    a: "Depende de a qué se dedica tu empleador, no de tu tarea. Un administrativo de un supermercado está en Comercio (CCT 130/75). Un administrativo de una constructora está en UOCRA o en el convenio de empleados de la construcción, según su rol. El convenio y tu categoría figuran en el recibo de sueldo. Si no aparecen, pedilos en tu trabajo o consultá al sindicato de la actividad.",
  },
  {
    q: "¿Me pueden pagar menos que la escala del convenio?",
    a: "No. La escala del convenio es un piso obligatorio (de orden público laboral): ningún acuerdo individual puede quedar por debajo. Sí te pueden pagar más, y muchos empleadores lo hacen. Esa diferencia suele figurar como «a cuenta de futuros aumentos» o como adicional voluntario.",
  },
  {
    q: "¿Qué es una paritaria?",
    a: "Es la negociación periódica entre el sindicato y las cámaras para actualizar las escalas del convenio. En 2026 la mayoría de los gremios acuerda aumentos chicos mes a mes (1,5% a 2% por mes). Además suman montos no remunerativos que después pasan al básico.",
  },
  {
    q: "¿Qué diferencia hay entre el básico y una suma no remunerativa?",
    a: "El básico es remunerativo: paga aportes (jubilación, PAMI, obra social) y cuenta para todo. Las sumas no remunerativas no pagan la mayoría de los aportes, por eso «rinden» más en mano. Pero son transitorias: los acuerdos suelen pasarlas al básico después de unos meses. En Comercio, por ejemplo, los $120.000 no remunerativos que se cobran desde 2025 pasan al básico entre diciembre de 2026 y mayo de 2027, de a $20.000 por mes.",
  },
  {
    q: "¿Cada cuánto se actualizan las escalas de esta página?",
    a: "Cada vez que el gremio publica una circular o se firma un acuerdo nuevo. Antes de publicar, chequeamos las escalas contra el documento oficial (FAECYS, UOCRA-CAMARCO). Cada página muestra la fecha del último chequeo. Si una escala todavía no tiene circular oficial, no la publicamos.",
  },
  {
    q: "¿Por qué acá hay menos gremios que en otros sitios?",
    a: "Porque solo publicamos escalas chequeadas contra la circular oficial del gremio o el acuerdo firmado. Nunca contra blogs o terceros, que suelen contradecirse. Vamos sumando gremios (Camioneros, UOM, Plástico) a medida que verificamos sus escalas.",
  },
  {
    q: "¿El convenio define también mi aguinaldo y mis vacaciones?",
    a: "El aguinaldo (SAC) y las vacaciones tienen un piso legal para todos (Ley 23.041 y LCT). Los convenios pueden mejorarlos o sumar adicionales propios. Tu sueldo de convenio sí pesa directo: el aguinaldo es el 50% del mejor sueldo del semestre y las vacaciones se pagan sobre tu sueldo habitual.",
  },
];


export default function ConveniosPage() {
  const mesComercio = vigenteEn(MESES_COMERCIO, periodoDeMes);
  const junioUocra = vigenteEn(MESES_UOCRA, periodoDeMes);
  const junioCamioneros = vigenteEn(MESES_CAMIONEROS, periodoDeMes);
  const junioChofer1 =
    basicoCamioneros(junioCamioneros.id, "chofer-primera")!;
  const junioAyudante =
    basicoCamioneros(junioCamioneros.id, "ayudante-mayor")!;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: `Convenios colectivos ${anioAR()}: escalas salariales por gremio`,
        url: "https://calcular.ar/convenios",
        inLanguage: "es-AR",
        hasPart: [
          { "@type": "WebApplication", name: "Calculadora de sueldo Empleados de Comercio", url: "https://calcular.ar/convenios/comercio" },
          { "@type": "WebApplication", name: "Calculadora de sueldo UOCRA", url: "https://calcular.ar/convenios/uocra" },
          { "@type": "WebApplication", name: "Calculadora de sueldo Camioneros", url: "https://calcular.ar/convenios/camioneros" },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <article className="space-y-10">
      <JsonLd data={jsonLd} />

      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
          Convenios colectivos {anioAR()}: cuánto se cobra por gremio
        </h1>
        <p className="text-zinc-600">
          Las escalas de cada gremio, <strong>chequeadas contra la circular oficial</strong>.
          Con calculadora por categoría, antigüedad y zona, y la tabla de cada mes. Si un número
          no está en el documento oficial, no lo publicamos.
        </p>
      </header>

      <SelloVerificado
        verificadoEl={COMERCIO_FUENTES.consultadoEl}
        fuente={COMERCIO_FUENTES.escalas}
        norma="Comercio, UOCRA y Camioneros"
      />

      <RespuestaPrimero actualizado={COMERCIO_FUENTES.consultadoEl}>
        <p>
          Un <strong>convenio colectivo de trabajo (CCT)</strong> fija el sueldo mínimo de una
          actividad. Ningún empleador puede pagar menos que su escala, estés afiliado al sindicato
          o no. Acá tenés las escalas de Empleados de Comercio (CCT 130/75), UOCRA construcción
          (CCT 76/75) y Camioneros (CCT 40/89), <strong>chequeadas contra la circular o el acuerdo
          oficial</strong>. Cada una trae calculadora por categoría, antigüedad y zona, y la tabla
          de cada mes.
        </p>
      </RespuestaPrimero>

      <Link
        href="/paritarias"
        className="group block rounded-xl border border-zinc-200 bg-white px-5 py-4 transition-colors duration-150 hover:border-emerald-400"
      >
        <span className="block font-semibold text-zinc-900 group-hover:text-emerald-700">
          Paritarias: qué aumento tiene cada gremio
        </span>
        <span className="mt-0.5 block text-sm text-zinc-600">
          Mes por mes, y cuándo se vuelven a reunir.
        </span>
      </Link>

      <section className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/convenios/comercio"
          className="group rounded-xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-emerald-400 hover:shadow"
        >
          <h2 className="font-semibold text-zinc-900 group-hover:text-emerald-700">
            Empleados de Comercio (CCT 130/75)
          </h2>
          <p className="mt-1.5 text-sm text-zinc-600">
            Básicos de {mesComercio.etiqueta.toLowerCase()}: {formatARS(mesComercio.basicos["maestranza-a"], 0)} a{" "}
            {formatARS(mesComercio.basicos["vendedor-d"], 0)}
            {mesComercio.noRemunerativo > 0
              ? ` + ${formatARS(mesComercio.noRemunerativo, 0)} no remunerativos`
              : ""}
            . Calculadora con antigüedad, presentismo y jornada parcial.
          </p>
        </Link>
        <Link
          href="/convenios/uocra"
          className="group rounded-xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-emerald-400 hover:shadow"
        >
          <h2 className="font-semibold text-zinc-900 group-hover:text-emerald-700">
            UOCRA construcción (CCT 76/75)
          </h2>
          <p className="mt-1.5 text-sm text-zinc-600">
            Jornales de {junioUocra.etiqueta.toLowerCase()}: {formatARS(junioUocra.jornales.ayudante.a, 0)} a{" "}
            {formatARS(junioUocra.jornales["oficial-especializado"]["c-austral"], 0)} la hora
            según categoría y zona. Calculadora de jornal a sueldo mensual, con asistencia
            perfecta.
          </p>
        </Link>
        <Link
          href="/convenios/camioneros"
          className="group rounded-xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-emerald-400 hover:shadow"
        >
          <h2 className="font-semibold text-zinc-900 group-hover:text-emerald-700">
            Camioneros (CCT 40/89)
          </h2>
          <p className="mt-1.5 text-sm text-zinc-600">
            Básicos de {junioCamioneros.etiqueta.toLowerCase()}: {formatARS(junioChofer1, 0)} (Chofer 1ª) a{" "}
            {formatARS(junioAyudante, 0)} (Ayudante). Escala nacional única sin zonas.
            Calculadora con antigüedad.
          </p>
        </Link>
        {["UOM (metalúrgicos)", "Plástico"].map((g) => (
          <div
            key={g}
            className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 p-5"
          >
            <h2 className="font-semibold text-zinc-400">
              {g}{" "}
              <span className="ml-1 rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                Muy pronto
              </span>
            </h2>
            <p className="mt-1.5 text-sm text-zinc-400">
              Lo publicamos apenas terminemos de verificar la escala contra la circular
              oficial del gremio.
            </p>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">Cómo verificamos cada escala</h2>
        <div className="space-y-3 text-zinc-600">
          <p>
            En las escalas de convenio es donde más se equivocan los sitios de sueldos. Las
            fuentes de segunda mano se contradicen, mezclan sumas fijas con bonos y publican
            tablas viejas. Acá el método es uno solo:{" "}
            <strong>el documento oficial o nada</strong>.
          </p>
          <ul className="list-inside list-disc space-y-1.5">
            <li>
              Cada tabla sale de la circular del gremio o del acuerdo firmado por las partes
              (FAECYS para Comercio, UOCRA-CAMARCO para construcción), leído completo.
            </li>
            <li>
              Antes de publicar, un script verifica la aritmética del acuerdo sobre la tabla
              (los tramos porcentuales, las incorporaciones al básico, los adicionales de
              zona).
            </li>
            <li>
              Cada página muestra la fuente y la fecha del último chequeo. Cuando un gremio
              firma un acuerdo nuevo, actualizamos la escala desde el documento, no desde las
              noticias.
            </li>
          </ul>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-zinc-900">Preguntas frecuentes</h2>
        <div className="space-y-3">
          {faqs.map((f) => (
            <details
              key={f.q}
              className="ca-acordeon group rounded-xl border border-zinc-200 bg-white p-4 open:shadow-sm"
            >
              <summary className="cursor-pointer font-semibold text-zinc-800 group-open:text-emerald-700">
                {f.q}
              </summary>
              <p className="mt-2 text-sm text-zinc-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <FuentesOficiales
        verificadoEl={COMERCIO_FUENTES.consultadoEl}
        fuentes={[
          COMERCIO_FUENTES.escalas,
          COMERCIO_FUENTES.acuerdo,
          ...respaldoUocraDe(junioUocra).fuentes,
        ]}
      >
        Con tu sueldo de convenio podés calcular tu{" "}
        <Link href="/aguinaldo" className="text-emerald-700 underline underline-offset-2">
          aguinaldo
        </Link>
        , tus{" "}
        <Link href="/vacaciones" className="text-emerald-700 underline underline-offset-2">
          vacaciones
        </Link>{" "}
        y tu{" "}
        <Link href="/indemnizacion" className="text-emerald-700 underline underline-offset-2">
          indemnización
        </Link>
        , o ver si tu paritaria le gana a la{" "}
        <Link href="/inflacion" className="text-emerald-700 underline underline-offset-2">
          inflación
        </Link>
        . Para saber cuánto te queda en mano, está el sueldo neto de{" "}
        <Link href="/sueldo-neto/comercio" className="text-emerald-700 underline underline-offset-2">
          Comercio
        </Link>
        , de{" "}
        <Link href="/sueldo-neto/construccion" className="text-emerald-700 underline underline-offset-2">
          la construcción
        </Link>{" "}
        y de{" "}
        <Link href="/sueldo-neto/camioneros" className="text-emerald-700 underline underline-offset-2">
          Camioneros
        </Link>
        . Si tu convenio venció, mirá{" "}
        <Link href="/convenio-vencido" className="text-emerald-700 underline underline-offset-2">
          qué pasa con un convenio vencido
        </Link>
        . Y si liquidás sueldos, tenés las{" "}
        <Link href="/planillas" className="text-emerald-700 underline underline-offset-2">
          planillas de Excel por convenio
        </Link>
        .
      </FuentesOficiales>
    </article>
  );
}
