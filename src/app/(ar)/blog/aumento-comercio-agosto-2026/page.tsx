import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { FirmaAutor } from "@/components/FirmaAutor";
import { RespuestaPrimero } from "@/components/RespuestaPrimero";
import { PlanillaComercioCTA } from "@/components/PlanillaComercioCTA";
import { articleSchema, ORGANIZACION } from "@/lib/schema";
import {
  CATEGORIAS_COMERCIO,
  COMERCIO_ACUERDOS,
  COMERCIO_FUENTES,
  COMERCIO_INCORPORACION,
  MESES_COMERCIO,
} from "@/data/convenios/comercio";
import { calcularComercio } from "@/lib/convenios";
import { formatARS } from "@/lib/formato";

const PUBLICADO = "30 de julio de 2026";
const SLUG = "/blog/aumento-comercio-agosto-2026";

const $ = (n: number) => formatARS(n, 0);
const pct = (n: number) =>
  n.toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// ── Todo lo numérico sale de la escala oficial, nunca escrito a mano ────────────
const ACUERDO_JULIO = COMERCIO_ACUERDOS.find((a) => a.id === "2026-07")!;
const TRAMOS = ACUERDO_JULIO.tramos;
const JUNIO = MESES_COMERCIO.find((m) => m.id === "junio-2026")!;
const JULIO = MESES_COMERCIO.find((m) => m.id === "julio-2026")!;
const AGOSTO = MESES_COMERCIO.find((m) => m.id === "agosto-2026")!;
const SEPTIEMBRE = MESES_COMERCIO.find((m) => m.id === "septiembre-2026")!;

const CAT_REF = "vendedor-b" as const;
const CAT_REF_NOMBRE = CATEGORIAS_COMERCIO.find((c) => c.id === CAT_REF)!.nombre;

const totalJunio = JUNIO.basicos[CAT_REF] + JUNIO.noRemunerativo;

// Ejemplo de referencia: jornada completa, sin antigüedad, con presentismo.
const agostoRef = calcularComercio({
  mesId: AGOSTO.id,
  categoriaId: CAT_REF,
  aniosAntiguedad: 0,
  jornadaFactor: 1,
  conPresentismo: true,
})!;

// Tabla de tramos: qué total de convenio deja cada mes para la categoría de referencia.
const tramos = TRAMOS.map((t) => {
  const mes = MESES_COMERCIO.find((m) => m.id === t.mesId)!;
  const total = mes.basicos[CAT_REF] + mes.noRemunerativo;
  return {
    etiqueta: mes.etiqueta,
    porcentaje: t.porcentaje,
    basico: mes.basicos[CAT_REF],
    noRem: mes.noRemunerativo,
    asignacion: mes.asignacionExtraordinaria ?? 0,
    total,
    subaDesdeJunio: total - totalJunio,
  };
});

// El interés compuesto que NO se aplica: si los tres 1,9% se acumularan, septiembre
// terminaría más arriba. Sirve para mostrar por qué "1,9% + 1,9% + 1,9%" ≠ 5,7%.
const acumuladoTeorico = (Math.pow(1.019, 3) - 1) * 100;
const totalSeptiembre = SEPTIEMBRE.basicos[CAT_REF] + SEPTIEMBRE.noRemunerativo;
const totalSiFueraAcumulativo = totalJunio * Math.pow(1.019, 3);
const diferenciaAcumulativo = totalSiFueraAcumulativo - totalSeptiembre;

const bonoTotal = ACUERDO_JULIO.bono.total;

// Escala completa de agosto por categoría (jornada completa, sin antigüedad).
const escalaAgosto = CATEGORIAS_COMERCIO.map((cat) => ({
  nombre: cat.nombre,
  basico: AGOSTO.basicos[cat.id],
  total: AGOSTO.basicos[cat.id] + AGOSTO.noRemunerativo + (AGOSTO.asignacionExtraordinaria ?? 0),
}));

export const metadata: Metadata = {
  title: "Aumento de Comercio agosto 2026: escala y bono de $50.000",
  description: `El acuerdo del 22/7/2026 da ${pct(TRAMOS[2].porcentaje)}% en tres tramos que no se acumulan y un bono de ${$(bonoTotal)} en dos cuotas. La escala oficial de agosto por categoría.`,
  alternates: { canonical: SLUG },
  openGraph: {
    type: "article",
    images: [
      {
        url: `/og?t=${encodeURIComponent("Aumento de Comercio: agosto 2026")}&s=${encodeURIComponent("Escala oficial + el bono de $50.000, explicado")}`,
        width: 1200,
        height: 630,
      },
    ],
  },
};

const faqs = [
  {
    q: "¿De cuánto es el aumento de comercio en agosto de 2026?",
    a: `El acuerdo del 22/7/2026 entre FAECYS y las cámaras (CAC, CAME y UDECA) da un ${pct(TRAMOS[2].porcentaje)}% para el trimestre, en tres tramos. Los tres se calculan sobre el mismo total de junio y NO se acumulan entre sí: +${pct(TRAMOS[0].porcentaje)}% en julio, +${pct(TRAMOS[1].porcentaje)}% en agosto y +${pct(TRAMOS[2].porcentaje)}% en septiembre. Para un ${CAT_REF_NOMBRE}, el total de convenio pasa de ${$(totalJunio)} en junio a ${$(tramos[1].total)} en agosto.`,
  },
  {
    q: "¿Cuándo se cobra el bono de $50.000 de comercio?",
    a: `En dos cuotas de ${$(JULIO.asignacionExtraordinaria ?? 0)}: una con el sueldo de julio y otra con el de agosto de 2026. En la escala oficial figura como «asignación extraordinaria por única vez». Es no remunerativa, y la circular dice expresamente que no cuenta para antigüedad ni presentismo. Se suma tal cual al recibo, sin que ningún adicional la multiplique. Tampoco entra en la base del aguinaldo.`,
  },
  {
    q: "¿El aumento del 1,9% de julio, agosto y septiembre se acumula?",
    a: `No, y es el error más repetido. Los tres tramos se calculan siempre sobre la MISMA base (el total de junio de 2026), así que el efecto final es ${pct(TRAMOS[2].porcentaje)}%, no ${pct(acumuladoTeorico)}%. Se ve en la misma escala de FAECYS: si se acumularan, en septiembre un ${CAT_REF_NOMBRE} tendría que cobrar ${$(Math.round(totalSiFueraAcumulativo))}, y la tabla oficial dice ${$(totalSeptiembre)}. Son ${$(Math.round(diferenciaAcumulativo))} de diferencia.`,
  },
  {
    q: "¿Los $120.000 no remunerativos se incorporaron al básico en julio?",
    a: `No. El acuerdo anterior (26/3/2026) preveía pasarlos al básico de una vez en julio, pero el acuerdo del 22/7/2026 lo postergó. Los $120.000 siguen como suma no remunerativa hasta noviembre, y recién pasan al básico de a $20.000 por mes, entre diciembre de 2026 y mayo de 2027. Si tu recibo de julio muestra el básico sin las sumas no remunerativas, está mal armado.`,
  },
  {
    q: "¿Cuánto cobra un empleado de comercio en agosto de 2026?",
    a: `Un ${CAT_REF_NOMBRE} de jornada completa, sin antigüedad y con presentismo cobra ${$(agostoRef.bruto)} brutos en agosto (incluye el básico de ${$(AGOSTO.basicos[CAT_REF])}, los ${$(AGOSTO.noRemunerativo)} no remunerativos, el presentismo y la cuota de ${$(AGOSTO.asignacionExtraordinaria ?? 0)} del bono). En mano le quedan cerca de ${$(agostoRef.neto)}, antes de cuota sindical y Ganancias. El número exacto para tu categoría, antigüedad y jornada te lo da la calculadora de comercio.`,
  },
  {
    q: "¿La escala de septiembre vale también para octubre y noviembre?",
    a: "No. Eso decía la circular de julio, que publicaba una sola fila para septiembre, octubre y noviembre. El acuerdo del 27 de octubre de 2026 la reemplazó: octubre subió un 1,9%, noviembre un 3,8% y diciembre un 5,7%, siempre sobre el total de septiembre. Los valores que rigen hoy están en la página de Comercio.",
  },
  {
    q: "¿De dónde salen estos números?",
    a: `De la circular oficial «ACUERDO 07/2026» que FAECYS publicó el 28 de julio de 2026. Traía escalas hasta mayo de 2027, pero desde octubre las reemplaza el acuerdo del 27/10/2026. Verificamos las 21 categorías contra la escala de junio (que venía de la circular anterior): en todas, los tres tramos dan exactamente +${pct(TRAMOS[0].porcentaje)}%, +${pct(TRAMOS[1].porcentaje)}% y +${pct(TRAMOS[2].porcentaje)}%. No usamos versiones publicadas en medios.`,
  },
];

export default function Post() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      ORGANIZACION,
      articleSchema({
        titulo: "Aumento de Comercio agosto 2026: escala y bono de $50.000",
        descripcion:
          "El acuerdo paritario del 22/7/2026 de Empleados de Comercio (CCT 130/75): los tres tramos no acumulativos, el bono de $50.000 en dos cuotas, la escala oficial de agosto por categoría y el nuevo cronograma de incorporación de los $120.000 al básico.",
        url: SLUG,
        modificado: "2026-12-23",
        publicado: "2026-07-30",
      }),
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
    <article className="space-y-8">
      <JsonLd data={jsonLd} />

      <header className="space-y-3">
        <p className="text-xs text-zinc-400">
          Guías · <FirmaAutor prefijo="por" /> · {PUBLICADO} · datos verificados al {COMERCIO_FUENTES.consultadoEl}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
          Aumento de Comercio en agosto 2026: la escala, el bono de $50.000 y cuánto cobrás
        </h1>
        <p className="text-zinc-600">
          FAECYS publicó el 28 de julio la circular con las escalas del acuerdo paritario del 22
          de julio. Trae tres cosas que conviene separar: un aumento en tramos que{" "}
          <strong>no se acumulan</strong>, un bono de {$(bonoTotal)} en dos cuotas, y un cambio
          en el calendario de los $120.000 no remunerativos, que muchos todavía creen que ya pasaron
          al básico.
        </p>
      </header>

      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <strong>Esta nota explica el acuerdo de julio.</strong> Desde octubre de 2026 rige otro, firmado el 27 de
        octubre, con sueldos más altos. Lo que se cobra hoy está en{" "}
        <Link href="/convenios/comercio" className="font-semibold underline underline-offset-2">
          la escala de Comercio vigente
        </Link>
        .
      </p>

      <RespuestaPrimero actualizado={COMERCIO_FUENTES.consultadoEl}>
        <p>
          El acuerdo da un{" "}
          <strong>{pct(TRAMOS[2].porcentaje)}% para el trimestre</strong>{" "}
          en tres tramos que se calculan sobre el <strong>mismo total de junio</strong> y no se
          acumulan: +{pct(TRAMOS[0].porcentaje)}% en julio, +
          {pct(TRAMOS[1].porcentaje)}% en agosto y +
          {pct(TRAMOS[2].porcentaje)}% en septiembre. Más un{" "}
          <strong>bono de {$(bonoTotal)}</strong> en dos cuotas de{" "}
          {$(JULIO.asignacionExtraordinaria ?? 0)}, con los sueldos de julio y agosto. En agosto,
          un {CAT_REF_NOMBRE} de jornada completa, sin antigüedad y con presentismo cobra{" "}
          <strong>{$(agostoRef.bruto)} brutos</strong> y le quedan{" "}
          <strong>≈ {$(agostoRef.neto)} en mano</strong>. Los $120.000 no remunerativos{" "}
          <strong>no pasaron al básico en julio</strong>: recién pasan entre diciembre de 2026 y
          mayo de 2027.
        </p>
      </RespuestaPrimero>

      <p className="text-zinc-600">
        ¿Querés tu número exacto, con tu categoría, tu antigüedad y tu jornada? Está en la{" "}
        <Link href="/convenios/comercio" className="text-emerald-700 underline">
          calculadora de sueldo de comercio
        </Link>
        , con la{" "}
        <Link href="/convenios/comercio/agosto-2026" className="text-emerald-700 underline">
          escala de Comercio de agosto 2026
        </Link>{" "}
        completa. El neto en mano está en{" "}
        <Link href="/sueldo-neto/comercio" className="text-emerald-700 underline">
          sueldo neto de comercio
        </Link>
        . Abajo está de dónde sale cada peso.
      </p>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          Los tres tramos, mes por mes (y por qué no se suman)
        </h2>
        <p className="text-zinc-600">
          Casi todas las notas cuentan el aumento como «tres subas del{" "}
          {pct(TRAMOS[0].porcentaje)}%». Es cierto, pero lleva al error de
          multiplicarlas. En la escala oficial, cada tramo se aplica sobre el{" "}
          <strong>total de junio de 2026</strong> (básico + los {$(JUNIO.noRemunerativo)} no
          remunerativos), no sobre el mes anterior. Por eso el efecto acumulado del trimestre es{" "}
          {pct(TRAMOS[2].porcentaje)}% y no{" "}
          {pct(acumuladoTeorico)}%.
        </p>
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="border-b border-zinc-200 px-4 py-2.5 text-left text-xs text-zinc-500">
                {CAT_REF_NOMBRE}, jornada completa, sin antigüedad ni presentismo
              </caption>
              <thead>
                <tr className="bg-zinc-50 text-left text-zinc-700">
                  <th className="px-4 py-2.5 font-semibold">Mes</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Sobre junio</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Básico</th>
                  <th className="px-4 py-2.5 text-right font-semibold">No rem.</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Bono</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Total de convenio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                <tr className="text-zinc-500">
                  <td className="px-4 py-2">{JUNIO.etiqueta} (base)</td>
                  <td className="px-4 py-2 text-right">—</td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {$(JUNIO.basicos[CAT_REF])}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{$(JUNIO.noRemunerativo)}</td>
                  <td className="px-4 py-2 text-right">—</td>
                  <td className="px-4 py-2 text-right tabular-nums">{$(totalJunio)}</td>
                </tr>
                {tramos.map((t) => (
                  <tr key={t.etiqueta}>
                    <td className="px-4 py-2 font-medium text-zinc-800">{t.etiqueta}</td>
                    <td className="px-4 py-2 text-right font-medium text-emerald-700">
                      +{pct(t.porcentaje)}%
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-zinc-700">
                      {$(t.basico)}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-zinc-700">
                      {$(t.noRem)}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-zinc-700">
                      {t.asignacion > 0 ? $(t.asignacion) : "—"}
                    </td>
                    <td className="px-4 py-2 text-right font-semibold tabular-nums text-zinc-900">
                      {$(t.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          <strong>La prueba de que no se acumulan:</strong> si los tres{" "}
          {pct(TRAMOS[0].porcentaje)}% se aplicaran uno sobre otro, en
          septiembre un {CAT_REF_NOMBRE} tendría que cobrar{" "}
          {$(Math.round(totalSiFueraAcumulativo))} de convenio. La tabla oficial de FAECYS dice{" "}
          {$(totalSeptiembre)}: {$(Math.round(diferenciaAcumulativo))} menos. La columna «sobre
          junio» de arriba sale de dividir cada total por el de junio, categoría por categoría. Da
          exactamente {pct(tramos[0].porcentaje)}%, {pct(tramos[1].porcentaje)}% y{" "}
          {pct(tramos[2].porcentaje)}% en las 21.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          El bono de {$(bonoTotal)}: cómo se cobra y qué no arrastra
        </h2>
        <div className="space-y-3 text-zinc-600">
          <p>
            En la escala figura como <strong>«asignación extraordinaria por única vez»</strong> y
            se paga en dos cuotas de {$(JULIO.asignacionExtraordinaria ?? 0)}: una con el sueldo
            de julio y otra con el de agosto. Es no remunerativa, así que solo tiene el 3% de
            obra social, no el 17% completo.
          </p>
          <p>
            El detalle que más plata mueve está al pie de cada tabla de la circular:{" "}
            <strong>
              la asignación queda expresamente afuera de la antigüedad y del presentismo
            </strong>
            . O sea, no se multiplica por nada. Alguien con 20 años de antigüedad cobra los mismos{" "}
            {$(JULIO.asignacionExtraordinaria ?? 0)} que alguien que entró el mes pasado. Por la
            misma razón, no suma para el aguinaldo de diciembre.
          </p>
          <p>
            Si trabajás jornada reducida, sí es proporcional: la escala de 6 horas de la misma
            circular la muestra en {$((JULIO.asignacionExtraordinaria ?? 0) * 0.75)}, el 75%.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          Escala completa de {AGOSTO.etiqueta.toLowerCase()}, por categoría
        </h2>
        <p className="text-zinc-600">
          Jornada completa, sin antigüedad. El total incluye el básico, los{" "}
          {$(AGOSTO.noRemunerativo)} no remunerativos y la cuota de{" "}
          {$(AGOSTO.asignacionExtraordinaria ?? 0)} del bono. Falta sumarle tu antigüedad (1% por
          año) y el presentismo (8,33%) si los cobrás.
        </p>
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-zinc-50 text-left text-zinc-700">
                  <th className="px-4 py-2.5 font-semibold">Categoría</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Básico</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Total con no rem. y bono</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {escalaAgosto.map((c) => (
                  <tr key={c.nombre}>
                    <td className="px-4 py-2 text-zinc-700">{c.nombre}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-zinc-700">
                      {$(c.basico)}
                    </td>
                    <td className="px-4 py-2 text-right font-medium tabular-nums text-zinc-900">
                      {$(c.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="text-xs text-zinc-400">
          Mes por mes:{" "}
          <Link href="/convenios/comercio/julio-2026" className="text-emerald-700 underline">
            julio
          </Link>
          ,{" "}
          <Link href="/convenios/comercio/agosto-2026" className="text-emerald-700 underline">
            agosto
          </Link>{" "}
          y{" "}
          <Link href="/convenios/comercio/septiembre-2026" className="text-emerald-700 underline">
            septiembre
          </Link>{" "}
          de 2026.
        </p>
      </section>

      <PlanillaComercioCTA />

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          Los $120.000 no se incorporaron en julio: el cronograma real
        </h2>
        <div className="space-y-3 text-zinc-600">
          <p>
            Este punto va a generar muchos recibos mal armados. El acuerdo de marzo de 2026 decía
            que los {$(JUNIO.noRemunerativo)} no remunerativos pasaban al básico en julio. El
            acuerdo del 22 de julio <strong>cambió eso</strong>: siguen como suma no remunerativa
            hasta noviembre, y pasan al básico de a $20.000 por mes desde diciembre.
          </p>
          <p>
            Mientras dura ese pase, <strong>el total del mes no cambia</strong>. Lo que cambia es
            cuánto de ese total es remunerativo, y eso sí te afecta. Cada tramo que pasa al básico
            paga 17% de descuentos en vez de 3% (te queda menos en mano), pero también sube tu base
            de jubilación, de indemnización, de vacaciones y de horas extra.
          </p>
        </div>
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-zinc-100">
              {COMERCIO_INCORPORACION.map((tramo) => (
                <tr key={tramo.etiqueta}>
                  <td className="px-4 py-2 text-zinc-700">{tramo.etiqueta}</td>
                  <td className="px-4 py-2 text-right tabular-nums text-zinc-900">
                    {$(tramo.noRemunerativo)} no remunerativos
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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

      <section className="space-y-3 rounded-xl bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-zinc-900">Fuentes oficiales</h2>
        <ul className="space-y-1.5 text-sm text-zinc-600">
          {[COMERCIO_FUENTES.escalasJulio, COMERCIO_FUENTES.acuerdoJulio, COMERCIO_FUENTES.cct].map((f) => (
            <li key={f.url}>
              •{" "}
              <a
                href={f.url}
                rel="nofollow noopener"
                target="_blank"
                className="text-emerald-700 underline"
              >
                {f.nombre}
              </a>
            </li>
          ))}
        </ul>
        <p className="text-xs text-zinc-400">
          Última verificación: {COMERCIO_FUENTES.consultadoEl}. Seguí con{" "}
          <Link href="/convenios/comercio" className="text-emerald-700 underline">
            la calculadora de comercio
          </Link>
          , el{" "}
          <Link
            href="/blog/como-calcular-aguinaldo-empleado-de-comercio"
            className="text-emerald-700 underline"
          >
            aguinaldo paso a paso
          </Link>{" "}
          o{" "}
          <Link
            href="/blog/modelo-recibo-de-sueldo-empleado-de-comercio"
            className="text-emerald-700 underline"
          >
            cómo se lee tu recibo
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
