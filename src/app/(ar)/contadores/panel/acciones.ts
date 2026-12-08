"use server";

import { revalidatePath } from "next/cache";
import { usuarioActual } from "@/lib/auth/sesion";
import { permitido } from "@/lib/limite";
import { cancelarPreapproval } from "@/lib/mp-preapproval";
import { servicio } from "@/lib/supabase/servicio";
import { nuevaClave } from "@/lib/contadores/claves";
import { receptorDe } from "@/lib/facturas/receptor";
import { estudioDe, sincronizarSuscripcion, type Estudio } from "@/lib/contadores/estudio";
import { PLANES, planVigente } from "@/lib/contadores/planes";

const CONVENIOS_CLIENTE = new Set(["comercio", "uocra", "uocra-577", "camioneros", "casas-particulares", "otro"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_CLAVES = 5;

export type Resultado<T = undefined> = { ok: true; dato?: T } | { ok: false; error: string };

// Toda acción deriva el estudio de la sesión validada con getUser(): ningún id de estudio viaja desde
// el cliente, y cada update filtra por estudio_id además del id de la fila.
async function propio(): Promise<Estudio | null> {
  const u = await usuarioActual();
  if (!u) return null;
  if (!(await permitido(`contadores-panel:${u.id}`, 60, 60))) return null;
  return estudioDe(u.id, u.email);
}

const SIN_SESION = { ok: false as const, error: "Tu sesión venció. Volvé a entrar." };

export async function crearClave(nombre: string): Promise<Resultado<{ id: string; clave: string; prefijo: string; nombre: string }>> {
  const est = await propio();
  if (!est) return SIN_SESION;
  const db = servicio();
  const { count } = await db.from("ca_api_claves").select("id", { count: "exact", head: true }).eq("estudio_id", est.id).is("revocada_at", null);
  if ((count ?? 0) >= MAX_CLAVES) return { ok: false, error: `Podés tener hasta ${MAX_CLAVES} claves activas.` };
  const n = nombre.trim().slice(0, 60) || "Clave";
  const { clave, prefijo, hash } = nuevaClave();
  const { data, error } = await db.from("ca_api_claves").insert({ estudio_id: est.id, nombre: n, prefijo, hash }).select("id").single();
  if (error || !data) return { ok: false, error: "No pudimos crear la clave. Probá de nuevo." };
  return { ok: true, dato: { id: data.id, clave, prefijo, nombre: n } };
}

export async function revocarClave(id: string, revocada: boolean): Promise<Resultado> {
  if (!UUID.test(id)) return { ok: false, error: "Clave inválida" };
  const est = await propio();
  if (!est) return SIN_SESION;
  const { error } = await servicio()
    .from("ca_api_claves")
    .update({ revocada_at: revocada ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("estudio_id", est.id);
  return error ? { ok: false, error: "No pudimos guardar el cambio." } : { ok: true };
}

export async function guardarFacturacion(d: { doc: string; nombre: string; condicion: string; domicilio: string }): Promise<Resultado> {
  const est = await propio();
  if (!est) return SIN_SESION;
  const r = receptorDe(d);
  if (!r.ok) return r;
  const { error } = await servicio()
    .from("ca_estudios")
    .update({
      factura_doc: r.receptor.doc_nro,
      factura_nombre: r.receptor.razon_social,
      factura_condicion: r.receptor.condicion_iva,
      factura_domicilio: r.receptor.domicilio,
      actualizado: new Date().toISOString(),
    })
    .eq("id", est.id);
  return error ? { ok: false, error: "No pudimos guardar tus datos." } : { ok: true };
}

export async function agregarCliente(c: { nombre: string; cuit: string; convenio: string; empleados: string }): Promise<Resultado<{ id: string }>> {
  const est = await propio();
  if (!est) return SIN_SESION;
  const nombre = c.nombre.trim().slice(0, 120);
  const cuit = c.cuit.replace(/\D/g, "");
  if (!nombre) return { ok: false, error: "Poné el nombre del cliente." };
  if (cuit && cuit.length !== 11) return { ok: false, error: "El CUIT tiene 11 números." };
  if (!CONVENIOS_CLIENTE.has(c.convenio)) return { ok: false, error: "Elegí un convenio." };
  const empleados = c.empleados.trim() ? Math.min(100000, Math.max(0, Math.floor(Number(c.empleados)) || 0)) : null;
  const db = servicio();
  const tope = PLANES[planVigente(est)].clientes;
  const { count } = await db.from("ca_estudio_clientes").select("id", { count: "exact", head: true }).eq("estudio_id", est.id).is("borrado_at", null);
  if ((count ?? 0) >= tope) return { ok: false, error: `Tu plan llega a ${tope} ${tope === 1 ? "cliente" : "clientes"}. Pasate a uno mayor para sumar más.` };
  const { data, error } = await db
    .from("ca_estudio_clientes")
    .insert({ estudio_id: est.id, nombre, cuit: cuit || null, convenio: c.convenio, empleados })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "No pudimos guardar el cliente." };
  return { ok: true, dato: { id: data.id } };
}

export async function quitarCliente(id: string, quitado: boolean): Promise<Resultado> {
  if (!UUID.test(id)) return { ok: false, error: "Cliente inválido" };
  const est = await propio();
  if (!est) return SIN_SESION;
  const { error } = await servicio()
    .from("ca_estudio_clientes")
    .update({ borrado_at: quitado ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("estudio_id", est.id);
  return error ? { ok: false, error: "No pudimos guardar el cambio." } : { ok: true };
}

export async function cambiarAvisos(activos: boolean): Promise<Resultado> {
  const est = await propio();
  if (!est) return SIN_SESION;
  const { error } = await servicio().from("ca_estudios").update({ avisos: activos }).eq("id", est.id);
  return error ? { ok: false, error: "No pudimos guardar el cambio." } : { ok: true };
}

// Se llama recién cuando vence el toast de Deshacer: cancelar en MP no tiene vuelta atrás.
export async function cancelarSuscripcion(): Promise<Resultado> {
  const est = await propio();
  if (!est) return SIN_SESION;
  if (!est.mp_preapproval_id) return { ok: false, error: "No tenés una suscripción activa." };
  try {
    const pre = await cancelarPreapproval(est.mp_preapproval_id);
    await sincronizarSuscripcion(est.mp_preapproval_id, pre);
  } catch (e) {
    console.error("[contadores] cancelar:", e instanceof Error ? e.message : e);
    return { ok: false, error: "MercadoPago no respondió. Probá de nuevo en un rato." };
  }
  revalidatePath("/contadores/panel");
  return { ok: true };
}
