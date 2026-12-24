import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { RespuestaPrimero } from "@/components/RespuestaPrimero";
import { ORGANIZACION, articleSchema, datasetSchema } from "@/lib/schema";
import { openGraphDe } from "@/lib/seo";
import {
  ANSES_2026,
  CRONOGRAMAS_DE,
  FECHAS_ACTUALIZADO_EL,
  FECHAS_PROVINCIAS_2026,
  type EstadoFecha,
} from "@/data/aguinaldo-fechas";
import { diaSemanaYMes, diaYMes, listaDeDias, proximaCuota } from "@/lib/aguinaldo-fechas";
import { hoyAR } from "@/lib/hoy";

const REFERENCIA = `${CRONOGRAMAS_DE.mes} de ${CRONOGRAMAS_DE.anio}`;

function estado() {
  const cuota = proximaCuota(hoyAR());
  return { cuota, conCronograma: cuota.anio === CRONOGRAMAS_DE.anio && cuota.mes === CRONOGRAMAS_DE.mes };
}

function textos() {
  const { cuota, conCronograma } = estado();
  return {
    titulo: `Cuándo se paga el aguinaldo ${cuota.anio}: fechas de pago`,
    descripcion: conCronograma
      ? `Cuándo se cobra el aguinaldo de ${cuota.mes} ${cuota.anio}: privados (vence el ${diaYMes(cuota.vencimientoISO)}), jubilados de ANSES y estatales por provincia, con la fuente de cada fecha.`
      : `El aguinaldo de ${cuota.mes} ${cuota.anio} vence el ${diaYMes(cuota.vencimientoISO)} para los privados. Cuándo lo cobran los jubilados de ANSES y los estatales de cada provincia.`,
  };
}

export function generateMetadata(): Metadata {
  const { titulo, descripcion } = textos();
  return {
    title: titulo,
    description: descripcion,
    alternates: { canonical: "/aguinaldo/fechas" },
    openGraph: openGraphDe({
      ruta: "/aguinaldo/fechas",
      titulo: "¿Cuándo se cobra el aguinaldo?",
      bajada: "Privados, ANSES y provincia por provincia, con fuente y fecha",
    }),
  };
}

const ESTADO_BADGE: Record<EstadoFecha, { texto: string; clase: string }> = {
  oficial: { texto: "Fuente oficial", clase: "bg-emerald-100 text-emerald-800" },
  anunciada: { texto: "Anunciada", clase: "bg-amber-100 text-amber-800" },
  "sin-anuncio": { texto: "Sin anuncio", clase: "bg-zinc-100 text-zinc-500" },
};

function preguntas() {
  const { cuota, conCronograma } = estado();
  return [
    {
      q: `¿Cuándo vence el aguinaldo de ${cuota.mes} ${cuota.anio}?`,
      a: `La ${cuota.ordinal} cuota (${cuota.periodo}) vence el ${diaYMes(cuota.vencimientoISO)} de ${cuota.anio} (art. 122 LCT, texto Ley 27.073). Tu empleador te la puede pagar antes, pero no después.`,
    },
    {
      q: "¿Hasta qué día me lo pueden pagar sin infracción?",
      a: `El vencimiento es el ${diaSemanaYMes(cuota.vencimientoISO)}. El art. 128 de la LCT da 4 días hábiles más de tolerancia (${listaDeDias(cuota.toleranciaISO)}), así que el último día es el ${diaSemanaYMes(cuota.topeISO)} de ${cuota.anio}. Pasada esa fecha, corresponde intimar el pago.`,
    },
    {
      q: "¿Cuándo cobran el aguinaldo los jubilados de ANSES?",
      a: conCronograma
        ? "Junto con el haber de diciembre, según la terminación del DNI y sin hacer ningún trámite. Las jubilaciones mínimas cobran entre el 9 y el 16 de diciembre, y las superiores a la mínima, entre el 17 y el 23."
        : `Junto con el haber de ${cuota.mes}, según la terminación del DNI y sin hacer ningún trámite. ANSES publica el calendario unas semanas antes. En ${REFERENCIA} las mínimas cobraron entre el 9 y el 16, y las superiores a la mínima, entre el 17 y el 23.`,
    },
    {
      q: "¿Los jubilados cobran algún bono junto con el aguinaldo?",
      a: conCronograma
        ? `Sí. En diciembre de 2026 hay un bono de hasta $70.000 (Decreto 1432/2026). Lo cobran completo las jubilaciones mínimas, la PUAM y las pensiones no contributivas, y quienes ganan un poco más que la mínima reciben la diferencia hasta $523.797. Una jubilación mínima cobra en total ${ANSES_2026.totalMinima} brutos, unos ${ANSES_2026.netoMinima} en mano.`
        : "En diciembre de 2026 hubo un bono de hasta $70.000 (Decreto 1432/2026), completo para las jubilaciones mínimas, la PUAM y las pensiones no contributivas. El bono se decide mes a mes por decreto, así que el de junio se confirma recién cuando sale el suyo.",
    },
    {
      q: conCronograma ? "¿Por qué mi provincia todavía no tiene fecha?" : `¿Cuándo anuncia mi provincia la fecha de ${cuota.mes}?`,
      a: conCronograma
        ? "Cada provincia anuncia su propio cronograma, en general en las dos primeras semanas del mes de pago. Si la tuya figura «sin anuncio», es porque no encontramos una fecha de este año con fuente: preguntá en tu área de personal o mirá el sitio del gobierno provincial."
        : "Cada provincia anuncia su propio cronograma, en general en las dos primeras semanas del mes de pago. La tabla de esta página muestra cómo pagó cada una la última vez.",
    },
    {
      q: "¿Qué hago si pasó la fecha y no me pagaron?",
      a: "Si sos privado y ya pasaron el vencimiento y los 4 días hábiles de tolerancia, reclamá por escrito (una carta documento intimando el pago). Si no te responden, denunciá ante la Secretaría de Trabajo de tu provincia. El aguinaldo es irrenunciable. Si el atraso se repite, puede ser injuria laboral: asesorate antes de decidir nada.",
    },
  ];
}

export default function FechasAguinaldoPage() {
  const { cuota, conCronograma } = estado();
  const { titulo, descripcion } = textos();
  const faqs = preguntas();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      ORGANIZACION,
      articleSchema({
        titulo,
        descripcion,
        url: "/aguinaldo/fechas",
        modificado: "2026-12-15",
      }),
      datasetSchema({
        nombre: `Fechas de pago del aguinaldo de ${REFERENCIA} en Argentina (privados, ANSES y provincias)`,
        descripcion:
          "Calendario de pago del aguinaldo (SAC) 2026: vencimiento de diciembre para privados, su tope con tolerancia, el cronograma de ANSES por terminación de DNI y la fecha anunciada por cada provincia, con la fuente oficial de cada una.",
        url: "/aguinaldo/fechas",
        modificado: "2026-12-15",
        fuenteNombre: "Ley de Contrato de Trabajo, arts. 122 y 128 (Infoleg)",
        fuenteUrl:
          "https://servicios.infoleg.gob.ar/infolegInternet/anexos/25000-29999/25552/texact.htm",
      }),
    ],
  };

  return (
    <article className="space-y-10">
      <JsonLd data={jsonLd} />

      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
          ¿Cuándo se cobra el aguinaldo? Fechas de pago {cuota.anio}
        </h1>
        <p className="text-zinc-600">
          La {cuota.ordinal} cuota del aguinaldo vence el{" "}
          <strong>
            {diaYMes(cuota.vencimientoISO)} de {cuota.anio}
          </strong>
          . Si trabajás en el sector privado, esa es tu fecha. Si sos jubilado de ANSES, lo cobrás con
          el haber de {cuota.mes}, según tu DNI. Si sos estatal, depende de lo que anuncie tu
          provincia.
        </p>
        <p className="text-sm text-zinc-500">
          {conCronograma
            ? `Calendario de ${cuota.mes} verificado al ${FECHAS_ACTUALIZADO_EL}.`
            : `ANSES y las provincias todavía no publicaron el calendario de ${cuota.mes}: abajo tenés el de ${REFERENCIA} como referencia.`}
        </p>
      </header>

      <RespuestaPrimero actualizado={FECHAS_ACTUALIZADO_EL}>
        <p>
          Si sos <strong>empleado privado</strong>, el aguinaldo de {cuota.mes} ({cuota.periodo})
          vence el{" "}
          <strong>
            {diaYMes(cuota.vencimientoISO)} de {cuota.anio}
          </strong>{" "}
          (art. 122 LCT). Los <strong>jubilados de ANSES</strong> lo cobran con el haber de {cuota.mes},
          según el DNI{conCronograma ? ": las mínimas del 9 al 16 y el resto del 17 al 23" : ""}. Los{" "}
          <strong>estatales</strong> cobran el día que anuncia cada provincia
          {conCronograma ? ": abajo están las que ya lo hicieron, con su fuente" : ""}. ¿No sabés cuánto
          te toca? Calculalo en la{" "}
          <Link href="/aguinaldo">calculadora de aguinaldo</Link>.
        </p>
      </RespuestaPrimero>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">Empleados privados</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <h3 className="font-semibold text-emerald-900">Cuota de {cuota.mes}</h3>
            <p className="mt-1 text-2xl font-bold text-emerald-800">{diaYMes(cuota.vencimientoISO)}</p>
            <p className="mt-2 text-sm text-emerald-900">
              Es el vencimiento legal de la {cuota.ordinal} cuota ({cuota.periodo}). Art. 122 de la LCT,
              texto según Ley 27.073.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h3 className="font-semibold text-zinc-800">Último día con tolerancia</h3>
            <p className="mt-1 text-2xl font-bold text-zinc-700">{diaYMes(cuota.topeISO)}</p>
            <p className="mt-2 text-sm text-zinc-600">
              El art. 128 de la LCT suma 4 días hábiles ({listaDeDias(cuota.toleranciaISO)}): el tope es
              el {diaSemanaYMes(cuota.topeISO)} de {cuota.anio}.
            </p>
          </div>
        </div>
        <p className="text-sm text-zinc-600">
          ¿No sabés cuánto te corresponde? Usá la{" "}
          <Link href="/aguinaldo" className="text-emerald-700 underline">
            calculadora de aguinaldo
          </Link>{" "}
          (bruto y en mano) y mirá la{" "}
          <Link href="/aguinaldo/neto" className="text-emerald-700 underline">
            tabla de cuánto queda en mano
          </Link>
          .
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          {conCronograma
            ? "Jubilados y pensionados de ANSES: calendario por DNI"
            : `Jubilados y pensionados de ANSES: el calendario de ${REFERENCIA}`}
        </h2>
        <p className="text-zinc-600">
          El medio aguinaldo llega <strong>junto con el haber de {cuota.mes}</strong>, sin trámite.{" "}
          {conCronograma ? "Una jubilación mínima cobra" : `En ${REFERENCIA}, una jubilación mínima cobró`} en
          total {ANSES_2026.totalMinima} brutos ({ANSES_2026.minima} de haber, {ANSES_2026.sacMinima} de
          aguinaldo y {ANSES_2026.bono} de bono), unos {ANSES_2026.netoMinima} en mano.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
            <p className="border-b border-zinc-200 bg-zinc-50 px-4 py-2.5 text-sm font-semibold text-zinc-700">
              Jubilaciones mínimas
            </p>
            <table className="w-full text-sm">
              <tbody>
                {ANSES_2026.minimas.map(([dni, fecha]) => (
                  <tr key={dni} className="border-b border-zinc-100 last:border-0">
                    <td className="px-4 py-2 text-zinc-600">{dni}</td>
                    <td className="px-4 py-2 font-medium text-zinc-900">{fecha}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
            <p className="border-b border-zinc-200 bg-zinc-50 px-4 py-2.5 text-sm font-semibold text-zinc-700">
              Superiores a la mínima
            </p>
            <table className="w-full text-sm">
              <tbody>
                {ANSES_2026.superiores.map(([dni, fecha]) => (
                  <tr key={dni} className="border-b border-zinc-100 last:border-0">
                    <td className="px-4 py-2 text-zinc-600">{dni}</td>
                    <td className="px-4 py-2 font-medium text-zinc-900">{fecha}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900">
          {conCronograma
            ? "Estatales: fecha provincia por provincia"
            : `Estatales: cómo pagó cada provincia en ${REFERENCIA}`}
        </h2>
        <p className="text-zinc-600">
          Cada provincia anuncia su fecha por su cuenta. En cada fila vas a ver si la fecha viene de una{" "}
          <strong>fuente oficial</strong> del gobierno o de un <strong>anuncio</strong> que
          publicaron los medios.
        </p>
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-zinc-600">
                <th className="px-4 py-3 font-semibold">Jurisdicción</th>
                <th className="px-4 py-3 font-semibold">Fecha de pago</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
              </tr>
            </thead>
            <tbody>
              {FECHAS_PROVINCIAS_2026.map((f) => {
                const badge = ESTADO_BADGE[f.estado];
                return (
                  <tr key={f.jurisdiccion} className="border-b border-zinc-100 align-top last:border-0">
                    <td className="px-4 py-2.5 font-medium text-zinc-900">{f.jurisdiccion}</td>
                    <td className="px-4 py-2.5 text-zinc-700">
                      {f.fecha}
                      {f.fuenteUrl && (
                        <>
                          {" "}
                          <a
                            href={f.fuenteUrl}
                            rel="nofollow noopener"
                            target="_blank"
                            className="text-xs text-emerald-700 underline"
                          >
                            fuente
                          </a>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.clase}`}
                      >
                        {badge.texto}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-zinc-400">
          Ojo con lo que encontrás en Google: varias páginas oficiales que aparecen arriba son de
          los cronogramas de 2024 o 2025. Esta tabla solo usa anuncios de 2026 que verificamos, cada
          uno con su fuente.
        </p>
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
        <h2 className="text-base font-semibold text-zinc-900">Fuentes</h2>
        <p className="text-sm text-zinc-600">
          Vencimiento y tolerancia:{" "}
          <a
            href="https://servicios.infoleg.gob.ar/infolegInternet/anexos/25000-29999/25552/texact.htm"
            rel="nofollow noopener"
            target="_blank"
            className="text-emerald-700 underline"
          >
            arts. 122 y 128 de la LCT (Infoleg, texto actualizado)
          </a>
          . Cada fecha provincial tiene su fuente en la tabla (gobiernos provinciales y medios de
          diciembre 2026). El calendario de ANSES es el que difundió el organismo, tal como lo{" "}
          <a href={ANSES_2026.fuenteUrl} rel="nofollow noopener" target="_blank" className="text-emerald-700 underline">
            publicó Infobae
          </a>
          .
        </p>
        <p className="text-xs text-zinc-400">
          Última verificación: {FECHAS_ACTUALIZADO_EL}. ¿Te pagaron menos
          de lo que esperabas? Revisá la cuenta con la{" "}
          <Link href="/aguinaldo" className="text-emerald-700 underline">
            calculadora de aguinaldo
          </Link>
          . Si sos jubilado, mirá cuánto cobrás este mes en la{" "}
          <Link href="/jubilacion" className="text-emerald-700 underline">
            calculadora de jubilación
          </Link>
          . Y si terminó tu relación laboral, la{" "}
          <Link href="/indemnizacion" className="text-emerald-700 underline">
            calculadora de indemnización
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
