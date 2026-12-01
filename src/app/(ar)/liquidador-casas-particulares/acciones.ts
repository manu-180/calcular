"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { servicio } from "@/lib/supabase/servicio";
import { usuarioActual } from "@/lib/auth/sesion";
import { asegurarPerfil } from "@/lib/auth/perfil";
import { ipDelPedido, normalizarEmail } from "@/lib/auth/pedido";
import { mailCuenta, remitente, sendSingle } from "@/lib/email";
import { permitido } from "@/lib/limite";
import { registrarEvento } from "@/lib/rastreo-servidor";
import { hoyAR } from "@/lib/hoy";
import { parseDecimal, parseMonto } from "@/lib/formato";
import { LIQUIDADOR } from "@/data/liquidador-casas";
import { FECHA, PRIMER_PERIODO, liquidarMes, periodoInicial, type MotivoEgreso, type ReciboMes } from "@/lib/liquidador/motor";
import { cancelarSuscripcion, crearSuscripcion, leerSuscripcion } from "@/lib/liquidador/mp";
import {
  COLS_EMPLEADA,
  cuentaDe,
  emitirLiquidacionFinal,
  emitirRecibo,
  enlacePanel,
  tienePlanActivo,
  type FilaEmpleada,
} from "@/lib/liquidador/servidor";

export type EstadoAlta =
  | { estado: "inicial" }
  | { estado: "error"; mensaje: string; campo?: string }
  | { estado: "listo"; email: string; recibo: ReciboMes; trabajadora: string; conPdf: boolean; yaUsoPrueba: boolean; sinSesion: boolean };

const CATEGORIAS = ["supervisor", "tareas-especificas", "caseros", "asistencia-personas", "tareas-generales"];
const CONDICIONES = ["activo-mayor-18", "activo-menor-18", "jubilado"];
const t = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim() : "";
};
const numero = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));

type Datos = Omit<FilaEmpleada, "id" | "user_id" | "fecha_egreso" | "motivo_egreso" | "baja_at" | "created_at">;

function leerEmpleada(fd: FormData): { datos: Datos } | { error: string; campo: string } {
  const nombre = t(fd, "trabajadora").slice(0, 80);
  if (!nombre) return { error: "Escribí el nombre de la persona que trabaja en tu casa.", campo: "trabajadora" };
  const categoria = t(fd, "categoria");
  if (!CATEGORIAS.includes(categoria)) return { error: "Elegí la categoría.", campo: "categoria" };
  const modalidad = categoria === "caseros" ? "sin-retiro" : t(fd, "modalidad") === "sin-retiro" ? "sin-retiro" : "con-retiro";
  const horas = parseDecimal(t(fd, "horas"));
  if (!Number.isFinite(horas) || horas <= 0 || horas > 48) return { error: "Las horas por semana van de 1 a 48.", campo: "horas" };
  const ingreso = t(fd, "ingreso");
  if (!FECHA.test(ingreso) || ingreso > hoyAR()) return { error: "La fecha de ingreso no puede ser futura.", campo: "ingreso" };
  const condicion = CONDICIONES.includes(t(fd, "condicion")) ? t(fd, "condicion") : "activo-mayor-18";
  const pactadoTxt = t(fd, "pactado");
  const pactado = pactadoTxt ? parseMonto(pactadoTxt) : null;
  if (pactado !== null && (!Number.isFinite(pactado) || pactado <= 0 || pactado > 50_000_000)) return { error: "Revisá el sueldo acordado.", campo: "pactado" };
  const cuil = t(fd, "cuil").replace(/\s/g, "");
  if (cuil && !/^\d{2}-?\d{8}-?\d$/.test(cuil)) return { error: "El CUIL tiene 11 números.", campo: "cuil" };
  return {
    datos: {
      nombre,
      cuil: cuil || null,
      categoria_id: categoria,
      modalidad,
      horas_semanales: horas,
      zona_desfavorable: fd.get("zona") === "si",
      condicion: condicion as Datos["condicion"],
      fecha_ingreso: ingreso,
      sueldo_pactado: pactado,
    },
  };
}

/**
 * Alta sin clave: con el mail y los datos de la empleada se crea (o reusa) la cuenta, se liquida el primer
 * recibo, que es gratis, y sale por mail con el PDF y un link mágico al panel. La pantalla lo muestra al
 * instante, sin esperar al mail.
 */
export async function darDeAlta(_prev: EstadoAlta, fd: FormData): Promise<EstadoAlta> {
  if (t(fd, "sitio")) return { estado: "error", mensaje: "No pudimos procesar el pedido." };
  const sesion = await usuarioActual().catch(() => null);
  const email = sesion?.email ?? normalizarEmail(t(fd, "email"));
  if (!email) return { estado: "error", mensaje: "Revisá el mail: ahí te llega el recibo.", campo: "email" };
  const leido = leerEmpleada(fd);
  if ("error" in leido) return { estado: "error", mensaje: leido.error, campo: leido.campo };

  const ip = await ipDelPedido();
  if (!(await permitido(`liq-alta-ip:${ip}`, 12, 3600)) || !(await permitido(`liq-alta:${email}`, 6, 86400))) {
    return { estado: "error", mensaje: "Hiciste muchos intentos seguidos. Probá de nuevo en un rato." };
  }

  const periodo = periodoInicial(hoyAR(), leido.datos.fecha_ingreso);
  const vista = liquidarMes(
    {
      nombre: leido.datos.nombre,
      categoriaId: leido.datos.categoria_id,
      modalidad: leido.datos.modalidad,
      horasSemanales: leido.datos.horas_semanales,
      zonaDesfavorable: leido.datos.zona_desfavorable,
      condicion: leido.datos.condicion,
      fechaIngreso: leido.datos.fecha_ingreso,
      sueldoPactado: leido.datos.sueldo_pactado,
    },
    periodo,
  );
  if (!vista) return { estado: "error", mensaje: `Por ahora liquidamos desde ${PRIMER_PERIODO}. Revisá la categoría y la modalidad.`, campo: "categoria" };

  const link = await enlacePanel(email);
  if (!link) return { estado: "error", mensaje: "No pudimos crear tu cuenta. Probá de nuevo en un minuto." };
  const s = servicio();
  const listo = (conPdf: boolean, yaUsoPrueba: boolean): EstadoAlta => ({
    estado: "listo",
    email,
    recibo: vista,
    trabajadora: leido.datos.nombre,
    conPdf: sesion ? conPdf : true,
    yaUsoPrueba: sesion ? yaUsoPrueba : false,
    sinSesion: !sesion,
  });

  // Sin sesión nadie probó ser dueño del mail: a una cuenta que ya existe no se le escribe nada, sólo le sale
  // el link para entrar. La pantalla responde igual en los dos casos, así no revela qué mails tienen cuenta.
  const yaTenia = await s.from("ca_liq_cuentas").select("user_id", { head: true, count: "exact" }).eq("user_id", link.userId);
  if (!sesion && (yaTenia.count ?? 0) > 0) {
    const m = mailCuenta("entrar", link.url, "ar");
    await sendSingle({ from: remitente("ar"), to: [email], subject: m.asunto, html: m.html, text: m.texto }).catch(() => false);
    return listo(false, true);
  }
  await asegurarPerfil(link.userId, email, false);
  const nombre = t(fd, "empleador").slice(0, 80) || null;
  const cuit = t(fd, "cuit").replace(/\s/g, "") || null;
  const up = await s.from("ca_liq_cuentas").upsert({ user_id: link.userId, email, nombre, cuit }, { onConflict: "user_id", ignoreDuplicates: true });
  if (up.error) {
    console.error("[liquidador] alta cuenta:", up.error.message);
    return { estado: "error", mensaje: "No pudimos guardar los datos. Probá de nuevo en un minuto." };
  }
  if (nombre || cuit) {
    await s.from("ca_liq_cuentas").update({ ...(nombre ? { nombre } : {}), ...(cuit ? { cuit } : {}) }).eq("user_id", link.userId);
  }
  const cuenta = await cuentaDe(link.userId);
  if (!cuenta) return { estado: "error", mensaje: "No pudimos guardar los datos. Probá de nuevo en un minuto." };

  const { count: gratisUsados } = await s.from("ca_liq_recibos").select("id", { count: "exact", head: true }).eq("user_id", link.userId).eq("gratis", true);
  const activa = tienePlanActivo(cuenta);
  const puedePdf = activa || (gratisUsados ?? 0) === 0;

  const emp = await s.from("ca_liq_empleadas").insert({ ...leido.datos, user_id: link.userId }).select(COLS_EMPLEADA).single();
  if (emp.error) {
    console.error("[liquidador] alta empleada:", emp.error.message);
    return { estado: "error", mensaje: "No pudimos guardar los datos de la empleada. Revisalos y probá de nuevo." };
  }

  if (puedePdf) {
    const r = await emitirRecibo({ cuenta, empleada: emp.data as FilaEmpleada, periodo, gratis: !activa, enlace: link.url });
    if (!r?.enviado) console.error("[liquidador] el primer recibo no salió por mail", email.replace(/(.).+@/, "$1***@"));
  } else {
    const m = mailCuenta("entrar", link.url, "ar");
    await sendSingle({ from: remitente("ar"), to: [email], subject: m.asunto, html: m.html, text: m.texto }).catch(() => false);
  }

  after(() =>
    registrarEvento({ tipo: "registro", path: LIQUIDADOR.ruta, producto: LIQUIDADOR.slug, userId: link.userId, props: { via: "liquidador", pdf: puedePdf } }),
  );
  return listo(puedePdf, !puedePdf);
}

async function sesionObligatoria() {
  const u = await usuarioActual().catch(() => null);
  if (!u) redirect(`/login?next=${encodeURIComponent(LIQUIDADOR.rutaPanel)}`);
  return u;
}

/**
 * Arma la suscripción en MP (o reusa la pendiente) y manda a pagar. MP exige que se pague con la cuenta del
 * `payer_email`: por eso se pide el mail de Mercado Pago, que puede no ser el de la cuenta de calcular.
 */
export async function suscribirme(fd: FormData): Promise<void> {
  const u = await sesionObligatoria();
  const cuenta = await cuentaDe(u.id);
  if (!cuenta) redirect(LIQUIDADOR.ruta);
  if (tienePlanActivo(cuenta)) redirect(LIQUIDADOR.rutaPanel);
  const emailMp = normalizarEmail(t(fd, "email_mp")) ?? cuenta.email;

  let destino: string | undefined;
  if (cuenta.mp_preapproval_id && cuenta.sub_estado === "pendiente") {
    const previa = await leerSuscripcion(cuenta.mp_preapproval_id).catch(() => null);
    if (previa?.status === "pending" && previa.init_point && previa.payer_email?.toLowerCase() === emailMp) destino = previa.init_point;
  }
  if (!destino) {
    let pre;
    try {
      pre = await crearSuscripcion({
        userId: u.id,
        email: emailMp,
        monto: LIQUIDADOR.precioMensual,
        volverA: `https://calcular.ar${LIQUIDADOR.rutaPanel}?sub=vuelta`,
        motivo: "Liquidador de sueldo de casas particulares · calcular.ar",
      });
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      console.error("[liquidador] crear suscripción:", m);
      redirect(`${LIQUIDADOR.rutaPanel}?sub=${/site_mismatch|payer/i.test(m) ? "mail" : "error"}`);
    }
    await servicio()
      .from("ca_liq_cuentas")
      .update({ mp_preapproval_id: pre.id, sub_estado: "pendiente", sub_monto: LIQUIDADOR.precioMensual, sub_actualizado_at: new Date().toISOString() })
      .eq("user_id", u.id);
    destino = pre.init_point;
  }
  after(() => registrarEvento({ tipo: "checkout", path: LIQUIDADOR.rutaPanel, producto: LIQUIDADOR.slug, userId: u.id, valor: LIQUIDADOR.precioMensual }));
  if (!destino) redirect(`${LIQUIDADOR.rutaPanel}?sub=error`);
  redirect(destino);
}

export async function cancelarMiSuscripcion(): Promise<{ ok: boolean }> {
  const u = await sesionObligatoria();
  const cuenta = await cuentaDe(u.id);
  if (!cuenta?.mp_preapproval_id) return { ok: false };
  try {
    await cancelarSuscripcion(cuenta.mp_preapproval_id);
  } catch (e) {
    console.error("[liquidador] cancelar:", e instanceof Error ? e.message : e);
    return { ok: false };
  }
  await servicio().from("ca_liq_cuentas").update({ sub_estado: "cancelada", sub_actualizado_at: new Date().toISOString() }).eq("user_id", u.id);
  revalidatePath(LIQUIDADOR.rutaPanel);
  return { ok: true };
}

export async function borrarMisDatos(): Promise<{ ok: boolean }> {
  const u = await sesionObligatoria();
  const cuenta = await cuentaDe(u.id);
  if (!cuenta) return { ok: true };
  if (cuenta.mp_preapproval_id && ["pendiente", "activa", "pausada"].includes(cuenta.sub_estado)) {
    try {
      await cancelarSuscripcion(cuenta.mp_preapproval_id);
    } catch (e) {
      console.error("[liquidador] cancelar antes de borrar:", e instanceof Error ? e.message : e);
      return { ok: false };
    }
  }
  const { error } = await servicio().from("ca_liq_cuentas").delete().eq("user_id", u.id);
  if (error) return { ok: false };
  revalidatePath(LIQUIDADOR.rutaPanel);
  return { ok: true };
}

export type EstadoForm = { estado: "inicial" } | { estado: "error"; mensaje: string } | { estado: "ok"; mensaje: string };

async function empleadaPropia(userId: string, id: string): Promise<FilaEmpleada | null> {
  const { data } = await servicio().from("ca_liq_empleadas").select(COLS_EMPLEADA).eq("id", id).eq("user_id", userId).maybeSingle();
  return (data as FilaEmpleada | null) ?? null;
}

export async function actualizarEmpleada(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const u = await sesionObligatoria();
  const e = await empleadaPropia(u.id, t(fd, "id"));
  if (!e) return { estado: "error", mensaje: "No encontramos a esa persona en tu cuenta." };
  const leido = leerEmpleada(fd);
  if ("error" in leido) return { estado: "error", mensaje: leido.error };
  const { error } = await servicio().from("ca_liq_empleadas").update({ ...leido.datos, updated_at: new Date().toISOString() }).eq("id", e.id);
  if (error) return { estado: "error", mensaje: "No pudimos guardar los cambios." };
  revalidatePath(LIQUIDADOR.rutaPanel);
  return { estado: "ok", mensaje: "Listo: el próximo recibo sale con estos datos." };
}

export async function terminarRelacion(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const u = await sesionObligatoria();
  const cuenta = await cuentaDe(u.id);
  if (!cuenta || !tienePlanActivo(cuenta)) return { estado: "error", mensaje: "La liquidación final viene con la suscripción." };
  const e = await empleadaPropia(u.id, t(fd, "id"));
  if (!e) return { estado: "error", mensaje: "No encontramos a esa persona en tu cuenta." };
  const egreso = t(fd, "egreso");
  const motivo = t(fd, "motivo") as MotivoEgreso;
  if (!FECHA.test(egreso) || egreso < e.fecha_ingreso) return { estado: "error", mensaje: "Revisá la fecha de egreso." };
  if (!["despido", "renuncia", "mutuo-acuerdo"].includes(motivo)) return { estado: "error", mensaje: "Elegí el motivo." };
  const r = await emitirLiquidacionFinal({ cuenta, empleada: e, egreso, motivo });
  if (!r) return { estado: "error", mensaje: "No pudimos calcular la liquidación para esa fecha." };
  revalidatePath(LIQUIDADOR.rutaPanel);
  return { estado: "ok", mensaje: r.enviado ? "Te mandamos la liquidación final por mail." : "La liquidación quedó en tu panel." };
}
