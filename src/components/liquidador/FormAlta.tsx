"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { enviarSinReset } from "@/lib/enviar-sin-reset";
import { escalaVigente } from "@/data/casas-particulares";
import { LIQUIDADOR } from "@/data/liquidador-casas";
import { liquidarMes, periodoInicial } from "@/lib/liquidador/motor";
import { hoyAR } from "@/lib/hoy";
import { parseDecimal, parseMonto } from "@/lib/formato";
import { rastrear } from "@/lib/rastreo";
import { darDeAlta, type EstadoAlta } from "@/app/(ar)/liquidador-casas-particulares/acciones";
import { ReciboVivo } from "@/components/liquidador/ReciboVivo";

const campo =
  "mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-[15px] text-zinc-900 outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10";
const etiqueta = "block text-sm font-medium text-zinc-800";

function haceAnios(n: number): string {
  const [a, m] = hoyAR().split("-");
  return `${Number(a) - n}-${m}-01`;
}

export function FormAlta({ emailSesion }: { emailSesion?: string | null }) {
  const categorias = escalaVigente();
  const [estado, accion, enviando] = useActionState<EstadoAlta, FormData>(darDeAlta, { estado: "inicial" });

  const [trabajadora, setTrabajadora] = useState("");
  const [categoria, setCategoria] = useState("tareas-generales");
  const [modalidad, setModalidad] = useState<"con-retiro" | "sin-retiro">("con-retiro");
  const [horas, setHoras] = useState("24");
  const [ingreso, setIngreso] = useState(() => haceAnios(2));
  const [zona, setZona] = useState(false);
  const [pactado, setPactado] = useState("");
  const [mas, setMas] = useState(false);

  const soloSinRetiro = categoria === "caseros";
  const mod = soloSinRetiro ? "sin-retiro" : modalidad;

  // Los parámetros se leen al montar y no con useSearchParams: eso obligaba a envolver el formulario en
  // Suspense y en el celular la mitad de la pantalla quedaba vacía hasta hidratar.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const cat = q.get("categoria");
    if (cat && categorias.some((c) => c.id === cat)) setCategoria(cat);
    if (q.get("modalidad") === "sin-retiro") setModalidad("sin-retiro");
    const h = Number(q.get("horas"));
    if (Number.isFinite(h) && h > 0 && h <= 48) setHoras(String(h));
    if (q.get("zona") === "si") setZona(true);
    rastrear("vista_oferta", { producto: LIQUIDADOR.slug, props: { desde: q.get("desde") ?? "directo" } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const vista = useMemo(() => {
    const h = parseDecimal(horas);
    if (!Number.isFinite(h) || h <= 0 || h > 48 || !/^\d{4}-\d{2}-\d{2}$/.test(ingreso)) return null;
    const p = parseMonto(pactado);
    return liquidarMes(
      {
        nombre: trabajadora,
        categoriaId: categoria,
        modalidad: mod,
        horasSemanales: h,
        zonaDesfavorable: zona,
        condicion: "activo-mayor-18",
        fechaIngreso: ingreso,
        sueldoPactado: Number.isFinite(p) && p > 0 ? p : null,
      },
      periodoInicial(hoyAR(), ingreso),
    );
  }, [trabajadora, categoria, mod, horas, ingreso, zona, pactado]);

  if (estado.estado === "listo") {
    return (
      <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="motion-safe:animate-[ca-col_0.4s_var(--ease-fluid)_backwards]">
          <p className="text-sm font-semibold text-emerald-700">Listo</p>
          <h2 className="mt-1 text-3xl font-bold tracking-tight text-zinc-900">
            {estado.sinSesion ? "Revisá tu mail" : estado.conPdf ? `El recibo de ${estado.recibo.periodoTexto} va camino a tu mail` : "Te mandamos el link a tu panel"}
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-zinc-600">
            {estado.sinSesion ? (
              <>
                Le escribimos a <strong className="text-zinc-900">{estado.email}</strong>: el recibo de {estado.recibo.periodoTexto} en PDF para
                imprimir y firmar o, si ya tenías cuenta, el link para entrar a tu panel. Sin clave.
              </>
            ) : estado.conPdf ? (
              <>
                Lo mandamos a <strong className="text-zinc-900">{estado.email}</strong> en PDF, para imprimir y firmar. En el mismo mail
                hay un botón para entrar a tu panel, sin clave.
              </>
            ) : (
              <>
                Ya usaste el recibo de prueba. Entrá desde el mail que te llegó a <strong className="text-zinc-900">{estado.email}</strong> y activá
                el envío mensual para recibir el de {estado.trabajadora}.
              </>
            )}
          </p>
          <div className="mt-6 rounded-2xl border border-emerald-900/10 bg-emerald-50/70 p-5">
            <p className="font-semibold text-emerald-950">Que llegue solo todos los meses</p>
            <p className="mt-1 text-sm leading-relaxed text-emerald-900/80">
              Recibo con la escala nueva, aguinaldo y vacaciones cuando tocan, y el aviso antes del vencimiento de ARCA. $
              {LIQUIDADOR.precioMensual.toLocaleString("es-AR")} por mes con Mercado Pago. Se cancela con un toque.
            </p>
          </div>
          <p className="mt-4 text-xs text-zinc-500">¿No aparece? Fijate en spam o promociones.</p>
        </div>
        <ReciboVivo recibo={estado.recibo} trabajadora={estado.trabajadora} />
      </div>
    );
  }

  const error = estado.estado === "error" ? estado : null;

  return (
    <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_21rem]">
      <form
        action={accion}
        onSubmit={enviarSinReset(accion, () => rastrear("cta_compra", { producto: LIQUIDADOR.slug, props: { paso: "alta" } }))}
        className="space-y-5"
        noValidate
      >
        <input type="text" name="sitio" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
        <div>
          <label htmlFor="liq-trabajadora" className={etiqueta}>Nombre de quien trabaja en tu casa</label>
          <input id="liq-trabajadora" name="trabajadora" required maxLength={80} autoComplete="off" placeholder="Rosa Benítez" value={trabajadora} onChange={(e) => setTrabajadora(e.target.value)} className={campo} />
        </div>

        <div>
          <label htmlFor="liq-categoria" className={etiqueta}>Qué hace</label>
          <select id="liq-categoria" name="categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} className={campo}>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <fieldset>
            <legend className={etiqueta}>Modalidad</legend>
            <div className="mt-1.5 grid grid-cols-2 rounded-xl bg-zinc-100 p-1">
              {(["con-retiro", "sin-retiro"] as const).map((m) => {
                const activo = mod === m;
                const deshabilitado = soloSinRetiro && m === "con-retiro";
                return (
                  <label
                    key={m}
                    className={`relative cursor-pointer whitespace-nowrap rounded-lg px-2 py-2 text-center text-sm font-medium transition-[background-color,color,box-shadow] duration-200 ${activo ? "bg-white text-zinc-900 shadow-[0_1px_3px_rgba(0,0,0,0.12)]" : "text-zinc-600 hover:text-zinc-900"} ${deshabilitado ? "cursor-not-allowed opacity-40" : ""} has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-600/40`}
                  >
                    <input type="radio" name="modalidad" value={m} checked={activo} disabled={deshabilitado} onChange={() => setModalidad(m)} className="sr-only" />
                    {m === "con-retiro" ? "Con retiro" : "Sin retiro"}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <div>
            <label htmlFor="liq-horas" className={etiqueta}>Horas por semana</label>
            <input id="liq-horas" name="horas" inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)} className={campo} aria-invalid={error?.campo === "horas"} />
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="liq-ingreso" className={etiqueta}>Empezó a trabajar el</label>
            <input id="liq-ingreso" name="ingreso" type="date" max={hoyAR()} value={ingreso} onChange={(e) => setIngreso(e.target.value)} className={campo} aria-invalid={error?.campo === "ingreso"} />
          </div>
          <label className="flex cursor-pointer items-center gap-3 self-end rounded-xl border border-zinc-200 bg-white px-3.5 py-3 text-sm text-zinc-700 transition-colors hover:border-zinc-300 sm:mt-0">
            <input type="checkbox" name="zona" value="si" checked={zona} onChange={(e) => setZona(e.target.checked)} className="h-4 w-4 accent-emerald-700" />
            Patagonia o Patagones
          </label>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white/60">
          <button type="button" onClick={() => setMas((v) => !v)} aria-expanded={mas} className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-zinc-700 outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/40">
            Sueldo acordado y datos del recibo
            <span aria-hidden className={`text-zinc-400 transition-transform duration-200 ${mas ? "rotate-45" : ""}`}>+</span>
          </button>
          <div className={`grid gap-4 px-4 transition-[grid-template-rows,opacity,padding] duration-300 ease-[var(--ease-fluid)] ${mas ? "grid-rows-[1fr] pb-4 opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
            <div className="grid min-h-0 gap-4 overflow-hidden sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="liq-pactado" className={etiqueta}>Le pagás por mes <span className="font-normal text-zinc-400">(si es más que el mínimo)</span></label>
                <input id="liq-pactado" name="pactado" inputMode="numeric" placeholder="Opcional" value={pactado} onChange={(e) => setPactado(e.target.value)} className={campo} />
              </div>
              <div>
                <label htmlFor="liq-cuil" className={etiqueta}>Su CUIL</label>
                <input id="liq-cuil" name="cuil" inputMode="numeric" placeholder="27-12345678-9" className={campo} />
              </div>
              <div>
                <label htmlFor="liq-condicion" className={etiqueta}>Situación</label>
                <select id="liq-condicion" name="condicion" defaultValue="activo-mayor-18" className={campo}>
                  <option value="activo-mayor-18">Mayor de 18</option>
                  <option value="activo-menor-18">16 o 17 años</option>
                  <option value="jubilado">Jubilada</option>
                </select>
              </div>
              <div>
                <label htmlFor="liq-empleador" className={etiqueta}>Tu nombre</label>
                <input id="liq-empleador" name="empleador" autoComplete="name" className={campo} />
              </div>
              <div>
                <label htmlFor="liq-cuit" className={etiqueta}>Tu CUIT o CUIL</label>
                <input id="liq-cuit" name="cuit" inputMode="numeric" className={campo} />
              </div>
            </div>
          </div>
        </div>

        {!emailSesion && (
          <div>
            <label htmlFor="liq-email" className={etiqueta}>Tu mail</label>
            <input id="liq-email" name="email" type="email" required autoComplete="email" inputMode="email" placeholder="vos@mail.com" className={campo} aria-invalid={error?.campo === "email"} />
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
            {error.mensaje}
          </p>
        )}

        <div className="pt-1">
          <button
            type="submit"
            disabled={enviando || !vista}
            className="group relative w-full overflow-hidden rounded-xl bg-zinc-900 px-6 py-4 text-[15px] font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.16),0_8px_20px_-10px_rgba(0,0,0,0.4)] outline-none transition-[transform,background-color,box-shadow] duration-200 ease-[var(--ease-fluid)] hover:-translate-y-px hover:bg-zinc-800 hover:shadow-[0_2px_4px_rgba(0,0,0,0.18),0_14px_28px_-12px_rgba(0,0,0,0.45)] focus-visible:ring-4 focus-visible:ring-emerald-600/30 active:translate-y-0 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {enviando ? "Armando tu recibo…" : vista ? `Mandame el recibo de ${vista.periodoTexto.split(" de ")[0]}` : "Completá los datos"}
          </button>
          <p className="mt-2.5 text-center text-xs text-zinc-500">
            Gratis, sin tarjeta. Después, ${LIQUIDADOR.precioMensual.toLocaleString("es-AR")} por mes si querés que llegue solo.
          </p>
        </div>
      </form>

      <div className="order-first md:order-none md:sticky md:top-24 motion-safe:animate-[ca-col_0.55s_var(--ease-fluid)_0.12s_backwards]">
        {vista ? (
          <ReciboVivo recibo={vista} trabajadora={trabajadora} />
        ) : (
          <div className="flex h-80 items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white/50 text-sm text-zinc-500">
            Revisá las horas y la fecha de ingreso
          </div>
        )}
      </div>
    </div>
  );
}
