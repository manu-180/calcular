import type { Metadata } from "next";
import Link from "next/link";
import { EmailCapture } from "@/components/EmailCapture";
import { JsonLd } from "@/components/JsonLd";
import { RespuestaPrimero } from "@/components/RespuestaPrimero";
import { SelloVerificado } from "@/components/SelloVerificado";
import { CalculadoraAumento } from "@/components/monotributo/CalculadoraAumento";
import { OfertaMonotributo } from "@/components/oferta/OfertaMonotributo";
import {
  RECATEGORIZACION,
  VIGENCIA_DEL_TRAMITE,
  siguienteActualizacion,
  ventanaRecategorizacion,
} from "@/data/monotributo";
import { formatARS, formatPct } from "@/lib/formato";
import { nombreMes, nombrePeriodo, sumarMeses } from "@/lib/inflacion";
import { aumentoDeLaPagina, ultimoAumento, type Aumento } from "@/lib/monotributo-aumento";
import { datosOferta } from "@/lib/oferta";
import { ORGANIZACION, articleSchema } from "@/lib/schema";
import { openGraphDe } from "@/lib/seo";

export const revalidate = 86400;

const LEY = "https://servicios.infoleg.gob.ar/infolegInternet/anexos/50000-54999/51609/texact.htm";
const suba = (coeficiente: number, decimales = 1) => formatPct((coeficiente - 1) * 100, decimales);
const mayuscula = (t: string) => t[0].toUpperCase() + t.slice(1);

function contexto(a: Aumento) {
  const periodo = a.rigeDesde.slice(0, 7);
  const yaRige = a.estado === "vigente";
  const publicados = a.semestre.meses.filter((m) => m.variacion !== null);
  const faltan = a.semestre.meses.filter((m) => m.variacion === null).map((m) => nombreMes(m.periodo));
  return {
    yaRige,
    exacto: a.estado !== "estimado",
    mes: nombreMes(periodo),
    cuando: nombrePeriodo(periodo),
    publica: nombreMes(sumarMeses(periodo, -1)),
    primero: nombreMes(a.semestre.meses[0].periodo),
    ultimo: nombreMes(a.semestre.meses[5].periodo),
    ultimaPublicada: publicados.at(-1) ?? null,
    faltan,
  };
}

export function generateMetadata(): Metadata {
  const a = aumentoDeLaPagina();
  const { yaRige, exacto, cuando } = contexto(a);
  const corto = cuando.replace(" de ", " ");
  const title = `Monotributo ${corto}: cuánto ${yaRige ? "aumentó" : "aumenta"} cada categoría`;
  return {
    title,
    description: yaRige
      ? `Subió ${suba(a.coeficiente)} en ${cuando}. Elegí tu categoría y mirá cuánto pagás ahora y hasta cuánto podés facturar, con la tabla oficial de ARCA.`
      : `Sube ${exacto ? "" : "cerca de "}${suba(a.coeficiente)} en ${cuando}. Elegí tu categoría y mirá cuánto vas a pagar por mes y hasta cuánto vas a poder facturar.`,
    alternates: { canonical: "/monotributo/aumento" },
    openGraph: openGraphDe({
      ruta: "/monotributo/aumento",
      titulo: `Monotributo ${corto}`,
      bajada: `${yaRige ? "Subió" : "Sube"} ${exacto ? "" : "cerca de "}${suba(a.coeficiente)}. Mirá cuánto pagás en tu categoría.`,
    }),
  };
}

function Respuesta({ a }: { a: Aumento }) {
  const c = contexto(a);
  const A = [a.antes[0].totalServicios, a.despues[0].totalServicios];
  const K = [a.antes[10].totalServicios, a.despues[10].totalServicios];
  const unos = c.exacto ? "" : "unos ";
  return (
    <>
      <p>
        {a.estado === "vigente" && (
          <>
            El monotributo subió <strong>{suba(a.coeficiente)}</strong> en <strong>{c.cuando}</strong>.
          </>
        )}
        {a.estado === "oficial" && (
          <>
            El monotributo sube <strong>{suba(a.coeficiente)}</strong> en <strong>{c.cuando}</strong>. ARCA ya
            publicó la tabla nueva.
          </>
        )}
        {a.estado === "calculado" && (
          <>
            El monotributo sube <strong>{suba(a.coeficiente)}</strong> en <strong>{c.cuando}</strong>. Es la
            inflación de {c.primero} a {c.ultimo}, la que manda la ley.
          </>
        )}
        {a.estado === "estimado" && c.ultimaPublicada && (
          <>
            El monotributo aumenta en <strong>{c.cuando}</strong>. Con la inflación publicada hasta{" "}
            {nombreMes(c.ultimaPublicada.periodo)} ya hay <strong>{suba(a.semestre.piso)}</strong> seguro. Si{" "}
            {c.faltan.length === 1 ? `${c.faltan[0]} repite` : `los ${c.faltan.length} meses que faltan repiten`} el{" "}
            {formatPct(c.ultimaPublicada.variacion!, 1)} de {nombreMes(c.ultimaPublicada.periodo)}, la suba llega a{" "}
            <strong>{suba(a.coeficiente)}</strong>.
          </>
        )}{" "}
        {c.yaRige ? "La cuota de servicios de" : "En servicios,"} la categoría A {c.yaRige ? "pasó" : "pasa"} de{" "}
        {formatARS(A[0], 0)} a {unos}
        <strong>{formatARS(A[1], 0)}</strong> por mes, y la K, de {formatARS(K[0], 0)} a {unos}
        {formatARS(K[1], 0)}.
      </p>
      <p>
        {c.yaRige ? (
          <>
            Los topes de facturación subieron lo mismo. El próximo aumento es en{" "}
            {nombrePeriodo(siguienteActualizacion(a.rigeDesde).slice(0, 7))}.
          </>
        ) : (
          <>
            Los topes suben lo mismo, así que vas a poder facturar más sin cambiar de categoría.{" "}
            {a.estado !== "oficial" &&
              `ARCA publica la tabla oficial a mediados de ${c.publica}. Hasta ese día, estos números son una cuenta nuestra con la inflación del INDEC, igual a la que hace ARCA.`}
          </>
        )}
      </p>
    </>
  );
}

function crearFaqs(a: Aumento) {
  const c = contexto(a);
  const v = ventanaRecategorizacion();
  return [
    {
      q: `¿Cuánto ${c.yaRige ? "aumentó" : "aumenta"} el monotributo en ${c.cuando}?`,
      a: c.exacto
        ? `${suba(a.coeficiente)}. Es la inflación de ${c.primero} a ${c.ultimo}, y se aplica igual a la cuota y a los topes de todas las categorías.`
        : `Cerca de ${suba(a.coeficiente)}. Ya hay ${suba(a.semestre.piso)} seguro por la inflación publicada, y falta la de ${c.faltan.join(", ")}. El mismo porcentaje se aplica a la cuota y a los topes de todas las categorías.`,
    },
    {
      q: `¿Desde cuándo ${c.yaRige ? "se paga" : "voy a pagar"} la cuota nueva?`,
      a: `Desde la cuota de ${c.mes}, que vence el día 20 de ese mes, o el día hábil siguiente si cae en fin de semana o feriado.`,
    },
    {
      q: "¿Me recategorizo con los topes viejos o con los nuevos?",
      a: `Con los nuevos. ARCA publica la tabla a mediados de ${nombreMes(sumarMeses(v.cierreISO.slice(0, 7), -1))} y el trámite de ${v.textoMes} se hace con esos topes, ${v.textoCierre}. Por eso, si te pasaste por poco del tope de hoy, puede que no te toque subir.`,
    },
    {
      q: "¿Qué meses de facturación cuentan para la recategorización?",
      a: `Los doce meses del semestre calendario que terminó. Para el trámite de ${v.textoMes} se suma lo que facturaste entre ${v.dozeMeses}.`,
    },
    {
      q: "¿Cada cuánto aumenta el monotributo?",
      a: "Dos veces por año, en febrero y en agosto. En febrero se aplica la inflación de julio a diciembre, y en agosto, la de enero a junio.",
    },
  ];
}

export default function AumentoMonotributoPage() {
  const a = aumentoDeLaPagina();
  const c = contexto(a);
  const previo = ultimoAumento();
  const v = ventanaRecategorizacion();
  const faqs = crearFaqs(a);
  const titulo = `Monotributo ${c.cuando}: cuánto ${c.yaRige ? "aumentó" : "aumenta"} y cuánto pagás en tu categoría`;
  const acumulada = (hasta: number) =>
    a.semestre.meses.slice(0, hasta + 1).reduce((t, m) => t * (1 + (m.variacion ?? 0) / 100), 1);

  return (
    <article className="space-y-10">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            ORGANIZACION,
            articleSchema({
              titulo,
              descripcion: `Cuota y topes de las 11 categorías del monotributo antes y después de la actualización de ${c.cuando}.`,
              url: "/monotributo/aumento",
              modificado: "2026-12-24",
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
        }}
      />

      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">{titulo}</h1>
        <p className="text-zinc-600">
          Tocá tu categoría y mirá la cuota nueva, cuánto más es por mes y hasta cuánto {c.yaRige ? "podés" : "vas a poder"}{" "}
          facturar.
        </p>
      </header>

      <RespuestaPrimero>
        <Respuesta a={a} />
      </RespuestaPrimero>

      <CalculadoraAumento antes={a.antes} despues={a.despues} mes={c.mes} exacto={c.exacto} yaRige={c.yaRige} />

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          Las 11 categorías, {c.yaRige ? "antes y ahora" : `hoy y desde ${c.mes}`}
        </h2>
        <p className="text-sm text-zinc-600">
          En negrita, la cuota por mes y el tope para facturar en 12 meses de {c.cuando}
          {c.exacto ? "" : " (aproximados)"}. Debajo, los {c.yaRige ? "anteriores" : "de hoy"}.
        </p>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-semibold text-zinc-600">
                <th className="py-3 pl-3 pr-2 sm:px-4">
                  <span className="sr-only sm:not-sr-only">Categoría</span>
                </th>
                {["servicios", "venta"].map((t) => (
                  <th key={t} className="px-2 py-3 sm:px-4">
                    <span className="hidden sm:inline">Cuota </span>
                    <span className="capitalize sm:normal-case">{t}</span>
                  </th>
                ))}
                <th className="py-3 pl-2 pr-3 sm:px-4">
                  Tope<span className="hidden sm:inline"> en 12 meses</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {a.despues.map((d, i) => (
                <tr key={d.cat} className="border-b border-zinc-100 last:border-0">
                  <td className="py-2.5 pl-3 pr-2 font-bold text-emerald-700 sm:px-4">{d.cat}</td>
                  {(["totalServicios", "totalVenta", "ingresosBrutosMax"] as const).map((k) => (
                    <td key={k} className="px-2 py-2.5 tabular-nums sm:px-4">
                      <span className="block font-semibold text-zinc-900">{formatARS(d[k], 0)}</span>
                      <span className="block text-xs text-zinc-500">{formatARS(a.antes[i][k], 0)}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-zinc-600">
          Para ver superficie, energía, alquileres y el detalle de cada cuota, está la{" "}
          <Link href="/monotributo/categorias" className="text-emerald-700 underline">
            tabla completa de categorías
          </Link>
          .
        </p>
      </section>

      <OfertaMonotributo oferta={datosOferta("planilla-monotributo")} desde="monotributo-aumento" />

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">De dónde sale este número</h2>
        <p className="text-zinc-600">
          La{" "}
          <a href={LEY} rel="nofollow noopener" target="_blank" className="text-emerald-700 underline">
            ley del monotributo
          </a>{" "}
          (Ley 24.977, Anexo, art. 52) manda actualizar cuotas y topes dos veces por año con la inflación del
          semestre que terminó. Para {c.cuando} se cuenta la de {c.primero} a {c.ultimo}.
        </p>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
                <th className="px-4 py-3">Mes</th>
                <th className="px-4 py-3">Inflación</th>
                <th className="px-4 py-3">Acumulada</th>
              </tr>
            </thead>
            <tbody>
              {a.semestre.meses.map((m, i) => {
                return (
                  <tr key={m.periodo} className="border-b border-zinc-100 last:border-0">
                    <td className="px-4 py-2.5 text-zinc-800">{mayuscula(nombrePeriodo(m.periodo))}</td>
                    {m.variacion === null ? (
                      <td colSpan={2} className="px-4 py-2.5 text-zinc-500">
                        Se publica a mediados de {nombreMes(sumarMeses(m.periodo, 1))}
                      </td>
                    ) : (
                      <>
                        <td className="px-4 py-2.5 tabular-nums">{formatPct(m.variacion, 1)}</td>
                        <td className="px-4 py-2.5 font-medium tabular-nums text-zinc-900">{suba(acumulada(i))}</td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-zinc-600">
          {c.yaRige ? "La cuenta da" : `Con esta misma cuenta, el aumento de ${nombrePeriodo(previo.rigeDesde.slice(0, 7))} daba`}{" "}
          {suba(previo.semestre.coeficiente, 2)} y la tabla que publicó ARCA subió {suba(previo.coeficiente, 2)}.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">Antes de que cierre la recategorización</h2>
        <ol className="space-y-2.5">
          {[
            `Sumá lo que facturaste entre ${v.dozeMeses}. Van todas las facturas, sin restar gastos.`,
            `Comparalo con los topes de ${v.textoMes}, no con los anteriores.`,
            `Si te toca otra categoría, hacé el trámite en ARCA ${v.textoCierre}. Si seguís en la misma, no hacés nada.`,
          ].map((paso, i) => (
            <li key={i} className="flex gap-3 text-zinc-600">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">
                {i + 1}
              </span>
              <span>{paso}</span>
            </li>
          ))}
        </ol>
        <p className="text-sm text-zinc-600">
          La{" "}
          <Link href="/monotributo/recategorizacion" className="text-emerald-700 underline">
            calculadora de recategorización
          </Link>{" "}
          ya usa esos topes y te dice si subís, bajás o seguís igual.
        </p>
      </section>

      <EmailCapture
        source="monotributo-aumento"
        headline={a.estado === "oficial" || c.yaRige ? "Avisame cuando vuelva a aumentar" : "Avisame cuando ARCA publique la tabla"}
        subtext="Los lunes te mandamos lo que cambió en la semana: monotributo, inflación, escalas y leyes. Si no cambió nada, no te escribimos."
      />

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-zinc-900">Preguntas frecuentes</h2>
        <div className="space-y-3">
          {faqs.map((f) => (
            <details key={f.q} className="ca-acordeon group rounded-xl border border-zinc-200 bg-white p-4 open:shadow-sm">
              <summary className="cursor-pointer font-semibold text-zinc-800 group-open:text-emerald-700">{f.q}</summary>
              <p className="mt-2 text-sm text-zinc-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <SelloVerificado
        verificadoEl={VIGENCIA_DEL_TRAMITE.consultadoEl}
        fuente={{ nombre: "ARCA: categorías del monotributo", url: VIGENCIA_DEL_TRAMITE.fuenteUrl }}
        norma="Ley 24.977, Anexo, arts. 9 y 52"
      />
      <p className="text-xs text-zinc-400">
        Fechas y condiciones del trámite:{" "}
        <a href={RECATEGORIZACION.fuenteUrl} rel="nofollow noopener" target="_blank" className="underline">
          ARCA, recategorización
        </a>
        .
      </p>
    </article>
  );
}
