"use client";

import Link from "next/link";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { DeshacerToast, useDeshacer } from "@/components/ui/DeshacerToast";
import { CONDICIONES } from "@/lib/facturas/receptor";
import { insertarEn, quitarEn, type Quitada } from "@/lib/deshacer";
import { PLANES_PAGOS, precioARS, type Plan, type PlanPagoId } from "@/lib/contadores/planes";
import { BotonPlan } from "../_cliente";
import { agregarCliente, cambiarAvisos, cancelarSuscripcion, crearClave, guardarFacturacion, quitarCliente, revocarClave } from "./acciones";

export type ClienteFila = { id: string; nombre: string; cuit: string | null; convenio: string; empleados: number | null };
export type ClaveFila = { id: string; nombre: string; prefijo: string; creada: string; ultimo_uso: string | null };

const CONVENIOS: Record<string, string> = {
  comercio: "Comercio (130/75)",
  uocra: "UOCRA (76/75)",
  "uocra-577": "UOCRA redes (577/10)",
  camioneros: "Camioneros (40/89)",
  "casas-particulares": "Casas particulares",
  otro: "Otro convenio",
};

type Deshecho =
  | { tipo: "cliente"; fila: ClienteFila }
  | { tipo: "clave"; fila: ClaveFila }
  | { tipo: "cancelar"; timer: number };

const fecha = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(iso)) : "nunca";

const campo =
  "min-h-11 w-full rounded-xl bg-white px-3.5 text-[15px] text-zinc-900 ring-1 ring-zinc-900/10 outline-none transition-shadow placeholder:text-zinc-400 focus:shadow-[var(--ca-ring)]";
const botonSec =
  "inline-flex min-h-10 items-center justify-center rounded-xl bg-white px-4 text-sm font-semibold text-zinc-900 ring-1 ring-zinc-900/10 outline-none transition-[background-color,transform] duration-150 hover:bg-zinc-50 focus-visible:shadow-[var(--ca-ring)] active:scale-[0.97] disabled:opacity-50";

function Tarjeta({ titulo, accion, children }: { titulo: string; accion?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-[22px] bg-white p-6 shadow-[var(--shadow-alzada)] ring-1 ring-zinc-900/[0.05] sm:p-7">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold tracking-tight text-zinc-900">{titulo}</h2>
        {accion}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function Panel(p: {
  email: string;
  plan: Plan;
  estado: string;
  pagadoHasta: string | null;
  tieneSuscripcion: boolean;
  planPedido: PlanPagoId | null;
  error: string;
  avisos: boolean;
  clientes: ClienteFila[];
  claves: ClaveFila[];
  usoMes: number;
  facturacion: { doc: string; nombre: string; condicion: string; domicilio: string } | null;
  planillas: { slug: string; titulo: string; convenio: string }[];
}) {
  const [clientes, setClientes] = useState(p.clientes);
  const [claves, setClaves] = useState(p.claves);
  const [nueva, setNueva] = useState<{ clave: string; copiada: boolean } | null>(null);
  const [aviso, setAviso] = useState<string | null>(p.error === "mp" ? "MercadoPago no respondió. Probá de nuevo en un minuto." : p.error === "demasiados" ? "Demasiados intentos. Esperá un rato." : null);
  const [avisos, setAvisos] = useState(p.avisos);
  const [cancelando, setCancelando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [pendiente, empezar] = useTransition();
  const formCliente = useRef<HTMLFormElement>(null);
  const pago = p.plan.id !== "gratis";

  const { registrar, control } = useDeshacer<Deshecho>((q: Quitada<Deshecho>) => {
    const d = q.item;
    if (d.tipo === "cliente") {
      setClientes((l) => insertarEn(l, q.indice, d.fila));
      void quitarCliente(d.fila.id, false);
    } else if (d.tipo === "clave") {
      setClaves((l) => insertarEn(l, q.indice, d.fila));
      void revocarClave(d.fila.id, false);
    } else {
      window.clearTimeout(d.timer);
      setCancelando(false);
    }
  });

  function sacarCliente(i: number) {
    const { lista, quitada } = quitarEn(clientes, i);
    if (!quitada) return;
    setClientes(lista);
    registrar({ item: { tipo: "cliente", fila: quitada.item }, indice: i }, `Quitaste a ${quitada.item.nombre}`, "Cliente restaurado");
    void quitarCliente(quitada.item.id, true).then((r) => !r.ok && setAviso(r.error));
  }

  function sacarClave(i: number) {
    const { lista, quitada } = quitarEn(claves, i);
    if (!quitada) return;
    setClaves(lista);
    registrar({ item: { tipo: "clave", fila: quitada.item }, indice: i }, `Clave ${quitada.item.prefijo}… revocada`, "Clave restaurada");
    void revocarClave(quitada.item.id, true).then((r) => !r.ok && setAviso(r.error));
  }

  function cancelar() {
    setCancelando(true);
    const timer = window.setTimeout(() => {
      empezar(async () => {
        const r = await cancelarSuscripcion();
        if (!r.ok) {
          setAviso(r.error);
          setCancelando(false);
        }
      });
    }, 6500);
    registrar({ item: { tipo: "cancelar", timer }, indice: 0 }, "Cancelamos tu plan", "Tu plan sigue activo");
  }

  function sumarCliente(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const datos = { nombre: String(fd.get("nombre") ?? ""), cuit: String(fd.get("cuit") ?? ""), convenio: String(fd.get("convenio") ?? ""), empleados: String(fd.get("empleados") ?? "") };
    const temporal: ClienteFila = { id: `tmp-${Date.now()}`, nombre: datos.nombre.trim(), cuit: datos.cuit.replace(/\D/g, "") || null, convenio: datos.convenio, empleados: datos.empleados ? Number(datos.empleados) : null };
    if (!temporal.nombre) return setAviso("Poné el nombre del cliente.");
    setClientes((l) => [...l, temporal]);
    formCliente.current?.reset();
    empezar(async () => {
      const r = await agregarCliente(datos);
      if (r.ok && r.dato) setClientes((l) => l.map((c) => (c.id === temporal.id ? { ...c, id: r.dato!.id } : c)));
      else {
        setClientes((l) => l.filter((c) => c.id !== temporal.id));
        if (!r.ok) setAviso(r.error);
      }
    });
  }

  function guardarFactura(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const campoDe = (k: string) => String(fd.get(k) ?? "");
    setGuardado(true);
    empezar(async () => {
      const r = await guardarFacturacion({ doc: campoDe("doc"), nombre: campoDe("nombre"), condicion: campoDe("condicion"), domicilio: campoDe("domicilio") });
      if (!r.ok) {
        setGuardado(false);
        setAviso(r.error);
      }
    });
  }

  function generarClave() {
    empezar(async () => {
      const r = await crearClave(`Clave ${claves.length + 1}`);
      if (!r.ok || !r.dato) return setAviso(r.ok ? "No pudimos crear la clave." : r.error);
      const d = r.dato;
      setClaves((l) => [...l, { id: d.id, nombre: d.nombre, prefijo: d.prefijo, creada: new Date().toISOString(), ultimo_uso: null }]);
      setNueva({ clave: d.clave, copiada: false });
    });
  }

  const usoPct = Math.min(100, Math.round((p.usoMes / p.plan.pedidosApi) * 100));

  return (
    <main className="relative min-h-[80vh] bg-[var(--ca-papel)]">
      <div aria-hidden className="ca-cuadricula pointer-events-none absolute inset-x-0 top-0 h-[520px]" />
      <div className="relative mx-auto max-w-5xl px-5 py-12 sm:px-8 lg:py-16">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm text-zinc-500">{p.email}</p>
            <h1 className="mt-1 text-titular font-semibold text-zinc-900">Mi estudio</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${pago ? "bg-emerald-50 text-emerald-800 ring-emerald-600/15" : "bg-white text-zinc-700 ring-zinc-900/10"}`}>
              Plan {p.plan.nombre}
              {pago && !cancelando && p.estado !== "activa" && p.pagadoHasta ? ` · hasta el ${fecha(p.pagadoHasta)}` : ""}
            </span>
            {p.tieneSuscripcion && !cancelando && (
              <button type="button" onClick={cancelar} className="text-sm font-medium text-zinc-500 underline-offset-4 outline-none hover:text-zinc-900 hover:underline focus-visible:shadow-[var(--ca-ring)]">
                Cancelar plan
              </button>
            )}
          </div>
        </div>

        {aviso && (
          <div role="alert" className="mt-6 flex items-center justify-between gap-4 rounded-2xl bg-amber-50 px-5 py-3.5 text-[15px] text-amber-900 ring-1 ring-amber-600/20">
            {aviso}
            <button type="button" onClick={() => setAviso(null)} className="text-sm font-semibold underline-offset-4 hover:underline">Cerrar</button>
          </div>
        )}

        {!pago && (
          <section className="mt-8 rounded-[22px] bg-zinc-900 p-6 text-white shadow-[var(--shadow-flotante)] sm:p-8">
            <h2 className="text-xl font-semibold tracking-tight">{p.estado === "pendiente" ? "Estamos esperando la confirmación de MercadoPago" : "Activá tu plan"}</h2>
            <p className="mt-2 max-w-xl text-zinc-400">Planillas al día, clientes y aviso de paritarias. Cancelás cuando quieras.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {PLANES_PAGOS.map((pl) => (
                <div key={pl.id} className={`rounded-2xl p-4 ring-1 ${p.planPedido === pl.id ? "bg-white/10 ring-emerald-300/40" : "ring-white/10"}`}>
                  <p className="font-semibold">{pl.nombre} · {precioARS(pl.precio)}</p>
                  <p className="mb-4 mt-1 text-sm text-zinc-400">Hasta {pl.clientes} clientes</p>
                  <BotonPlan plan={pl.id} destacado={false}>Elegir</BotonPlan>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <Tarjeta titulo="Planillas" accion={!pago ? <span className="text-sm text-zinc-500">Con el plan</span> : undefined}>
            <ul className="-mx-2 max-h-[420px] overflow-auto">
              {p.planillas.map((pl) => (
                <li key={pl.slug}>
                  {pago ? (
                    <a href={`/api/contadores/planilla/${pl.slug}`} className="group flex items-center justify-between gap-4 rounded-xl px-2 py-2.5 outline-none transition-colors hover:bg-stone-50 focus-visible:shadow-[var(--ca-ring)]">
                      <span>
                        <span className="block text-[15px] font-medium text-zinc-900">{pl.titulo}</span>
                        <span className="block text-[13px] text-zinc-500">{pl.convenio}</span>
                      </span>
                      <span className="text-sm font-semibold text-emerald-700 transition-transform duration-150 group-hover:translate-y-0.5">Bajar ↓</span>
                    </a>
                  ) : (
                    <span className="flex items-center justify-between gap-4 px-2 py-2.5 text-zinc-400">
                      <span className="text-[15px]">{pl.titulo}</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </Tarjeta>

          <Tarjeta titulo="Clientes" accion={<span className="text-sm tabular-nums text-zinc-500">{clientes.length} de {p.plan.clientes}</span>}>
            {clientes.length === 0 && <p className="mb-4 text-[15px] text-zinc-500">Sumá tu primer cliente para recibir el aviso de su paritaria.</p>}
            <ul className="-mx-2 space-y-1">
              {clientes.map((c, i) => (
                <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl px-2 py-2 hover:bg-stone-50">
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-medium text-zinc-900">{c.nombre}</span>
                    <span className="block text-[13px] text-zinc-500">
                      {CONVENIOS[c.convenio] ?? c.convenio}
                      {c.empleados != null ? ` · ${c.empleados} empleados` : ""}
                      {c.cuit ? ` · ${c.cuit}` : ""}
                    </span>
                  </span>
                  <button type="button" onClick={() => sacarCliente(i)} aria-label={`Quitar a ${c.nombre}`} className="rounded-lg px-2.5 py-1.5 text-sm text-zinc-400 outline-none transition-colors hover:bg-white hover:text-zinc-900 focus-visible:shadow-[var(--ca-ring)]">
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
            {clientes.length < p.plan.clientes && (
              <form ref={formCliente} onSubmit={sumarCliente} className="mt-4 grid gap-2.5 sm:grid-cols-2">
                <input name="nombre" required maxLength={120} placeholder="Nombre o razón social" aria-label="Nombre del cliente" className={`${campo} sm:col-span-2`} />
                <select name="convenio" aria-label="Convenio" defaultValue="comercio" className={campo}>
                  {Object.entries(CONVENIOS).map(([id, n]) => (
                    <option key={id} value={id}>{n}</option>
                  ))}
                </select>
                <input name="empleados" inputMode="numeric" pattern="[0-9]*" placeholder="Empleados" aria-label="Cantidad de empleados" className={campo} />
                <input name="cuit" inputMode="numeric" placeholder="CUIT (opcional)" aria-label="CUIT" className={campo} />
                <button type="submit" disabled={pendiente} className={botonSec}>Sumar cliente</button>
              </form>
            )}
          </Tarjeta>

          <Tarjeta titulo="API de escalas" accion={<Link href="/contadores/api" className="text-sm font-semibold text-emerald-700 underline-offset-4 hover:underline">Documentación</Link>}>
            <div>
              <div className="flex justify-between text-sm text-zinc-600">
                <span>Consultas este mes</span>
                <span className="tabular-nums">{p.usoMes.toLocaleString("es-AR")} de {p.plan.pedidosApi.toLocaleString("es-AR")}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-900/[0.06]">
                <div className="h-full origin-left rounded-full bg-emerald-500 transition-transform duration-700 ease-[var(--ease-fluid)]" style={{ transform: `scaleX(${usoPct / 100})` }} />
              </div>
            </div>
            {nueva && (
              <div className="mt-5 rounded-2xl bg-zinc-950 p-4 text-white">
                <p className="text-sm text-zinc-400">Copiala ahora: no la vamos a volver a mostrar.</p>
                <div className="mt-2 flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-emerald-200">{nueva.clave}</code>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(nueva.clave).then(() => setNueva({ ...nueva, copiada: true }))}
                    className="min-h-9 shrink-0 rounded-lg bg-white/10 px-3 text-sm font-semibold outline-none hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-emerald-300"
                  >
                    {nueva.copiada ? "Copiada" : "Copiar"}
                  </button>
                </div>
              </div>
            )}
            <ul className="-mx-2 mt-4 space-y-1">
              {claves.map((k, i) => (
                <li key={k.id} className="flex items-center justify-between gap-3 rounded-xl px-2 py-2 hover:bg-stone-50">
                  <span>
                    <span className="block font-mono text-[14px] text-zinc-900">{k.prefijo}…</span>
                    <span className="block text-[13px] text-zinc-500">Último uso: {fecha(k.ultimo_uso)}</span>
                  </span>
                  <button type="button" onClick={() => sacarClave(i)} className="rounded-lg px-2.5 py-1.5 text-sm text-zinc-400 outline-none transition-colors hover:bg-white hover:text-zinc-900 focus-visible:shadow-[var(--ca-ring)]">
                    Revocar
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={generarClave} disabled={pendiente} className={`${botonSec} mt-4`}>
              Crear clave
            </button>
          </Tarjeta>

          {p.facturacion && (
            <Tarjeta titulo="Datos para tu factura">
              <form onSubmit={guardarFactura} onChange={() => setGuardado(false)} className="grid gap-2.5 sm:grid-cols-2">
                <input name="nombre" required maxLength={150} defaultValue={p.facturacion.nombre} placeholder="Nombre o razón social" aria-label="Nombre o razón social para la factura" className={`${campo} sm:col-span-2`} />
                <input name="doc" required inputMode="numeric" defaultValue={p.facturacion.doc} placeholder="CUIT o DNI" aria-label="CUIT o DNI" className={campo} />
                <select name="condicion" required aria-label="Condición frente al IVA" defaultValue={p.facturacion.condicion} className={campo}>
                  <option value="" disabled>Condición de IVA</option>
                  {CONDICIONES.map(([id, n]) => (
                    <option key={id} value={id}>{n}</option>
                  ))}
                </select>
                <input name="domicilio" maxLength={300} defaultValue={p.facturacion.domicilio} placeholder="Domicilio (opcional)" aria-label="Domicilio" className={`${campo} sm:col-span-2`} />
                <button type="submit" disabled={pendiente} className={botonSec}>{guardado ? "Guardado" : "Guardar"}</button>
              </form>
              <p className="mt-3 text-sm text-zinc-500">Te llega la factura C por mail después de cada cobro.</p>
            </Tarjeta>
          )}

          <Tarjeta titulo="Avisos de paritarias">
            <label className="flex cursor-pointer items-center justify-between gap-4">
              <span className="text-[15px] text-zinc-700">Mail el día que sale una escala nueva de mis convenios</span>
              <input
                type="checkbox"
                checked={avisos}
                onChange={(e) => {
                  const v = e.target.checked;
                  setAvisos(v);
                  void cambiarAvisos(v).then((r) => {
                    if (!r.ok) {
                      setAvisos(!v);
                      setAviso(r.error);
                    }
                  });
                }}
                className="size-5 shrink-0 accent-emerald-600"
              />
            </label>
            <p className="mt-4 text-sm text-zinc-500">
              <Link href="/contadores/widget" className="font-semibold text-zinc-900 underline-offset-4 hover:underline">Widget de escalas</Link> gratis para la web de tu estudio.
            </p>
          </Tarjeta>
        </div>
      </div>
      <DeshacerToast control={control} />
    </main>
  );
}
