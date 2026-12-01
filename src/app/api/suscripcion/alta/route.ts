import { NextRequest, NextResponse } from "next/server";
import { emailValido } from "@/lib/mp";
import { permitido } from "@/lib/limite";
import { servicio } from "@/lib/supabase/servicio";
import { esPlan, motivo, ofertaDe, precioPlan, referencia } from "@/lib/suscripcion/catalogo";
import { crearPreapproval } from "@/lib/suscripcion/mp";
import { enlaces, nuevoToken } from "@/lib/suscripcion/servidor";
import { ipDelPedido } from "@/lib/acceso-entrega";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SITE = "https://calcular.ar";
const ORIGENES = new Set([SITE, "https://www.calcular.ar", "http://localhost:3107", "http://localhost:3000"]);

const volver = (ruta: string, error: string) => NextResponse.redirect(`${SITE}${ruta}?suscripcion=${error}#suscripcion`, 303);

// POST del formulario de la oferta. A diferencia de la compra suelta, el mail es obligatorio: MP lo
// exige para crear la suscripción y es adonde llega cada planilla nueva.
export async function POST(req: NextRequest) {
  let datos: FormData;
  try {
    datos = await req.formData();
  } catch {
    return NextResponse.redirect(`${SITE}/planillas`, 303);
  }
  const oferta = ofertaDe(String(datos.get("p") ?? ""));
  if (!oferta) return NextResponse.redirect(`${SITE}/planillas`, 303);
  const ruta = oferta.producto.rutaLanding;
  const plan = String(datos.get("plan") ?? "mensual");
  const email = emailValido(String(datos.get("email") ?? "").trim());
  if (!esPlan(plan) || !email) return volver(ruta, "email");

  // Un formulario de otro sitio o el campo trampa completo: no se crea nada a nombre de ese mail.
  const origen = req.headers.get("origin");
  if ((origen !== null && !ORIGENES.has(origen)) || String(datos.get("sitio") ?? "") !== "") {
    console.warn("[suscripcion/alta] pedido sospechoso descartado", origen);
    return volver(ruta, "error");
  }
  const ip = ipDelPedido(req.headers) ?? "sin-ip";
  if (!(await permitido(`suscripcion-alta:${ip}`, 8, 600))) return volver(ruta, "error");

  const db = servicio();
  const monto = precioPlan(oferta, plan);
  let creada: string | null = null;
  try {
    // Quien vuelve a tocar Suscribirme con el mismo mail (cerró la pestaña de MP, se arrepintió del
    // plan) retoma su checkout en vez de llenar la cuenta de MP de suscripciones abandonadas.
    const desde = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { data: previa } = await db
      .from("ca_suscripciones")
      .select("init_point")
      .eq("email", email)
      .eq("producto", oferta.producto.slug)
      .eq("plan", plan)
      .eq("estado", "iniciada")
      .gte("creada_at", desde)
      .not("init_point", "is", null)
      .order("creada_at", { ascending: false })
      .limit(1)
      .abortSignal(AbortSignal.timeout(4000));
    const reusable = previa?.[0]?.init_point;
    if (reusable) return NextResponse.redirect(reusable, 303);

    const token = nuevoToken();
    const { data: fila, error } = await db
      .from("ca_suscripciones")
      .insert({
        producto: oferta.producto.slug,
        plan,
        email,
        monto,
        token,
        desde: String(datos.get("ruta") ?? "").slice(0, 120) || null,
      })
      .select("id")
      .abortSignal(AbortSignal.timeout(4000))
      .single();
    if (error || !fila) throw new Error(`ca_suscripciones insert: ${error?.message}`);
    const id = (fila as { id: string }).id;
    creada = id;

    const pre = await crearPreapproval({
      motivo: motivo(oferta, plan),
      referencia: referencia(oferta.producto.slug, plan, id),
      email,
      monto,
      meses: plan === "anual" ? 12 : 1,
      volver: enlaces({ id, token }).lista,
    });
    if (!pre.init_point) throw new Error("MP no devolvió init_point");
    await db
      .from("ca_suscripciones")
      .update({ mp_preapproval_id: pre.id, init_point: pre.init_point })
      .eq("id", id)
      .abortSignal(AbortSignal.timeout(4000));
    return NextResponse.redirect(pre.init_point, 303);
  } catch (e) {
    console.error("[suscripcion/alta]", oferta.producto.slug, e instanceof Error ? e.message : e);
    // Sin preapproval en MP la fila no sirve para nada: se borra para no dejar altas fantasma.
    if (creada) await db.from("ca_suscripciones").delete().eq("id", creada).is("mp_preapproval_id", null);
    return volver(ruta, "error");
  }
}
