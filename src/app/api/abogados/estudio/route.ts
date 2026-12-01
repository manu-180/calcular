import { NextRequest, NextResponse } from "next/server";
import { ipDelPedido } from "@/lib/acceso-entrega";
import { permitido } from "@/lib/limite";
import { servicio } from "@/lib/supabase/servicio";
import { PRECIO_PRIMER_MES, TERMINOS_VERSION, provincia, soloDigitos } from "@/lib/abogados/catalogo";
import { crearCobro, estudioDeLaProvincia } from "@/lib/abogados/servidor";

export const runtime = "nodejs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const texto = (x: unknown, max: number) => (typeof x === "string" ? x.trim().replace(/\s+/g, " ").slice(0, max) : "");

export async function POST(req: NextRequest) {
  if (!(await permitido(`abogados-alta:${ipDelPedido(req.headers) ?? "sin-ip"}`, 10, 3600))) {
    return NextResponse.json({ error: "Demasiados intentos. Probá en un rato." }, { status: 429 });
  }
  let b: Record<string, unknown>;
  try {
    const j = await req.json();
    b = j && typeof j === "object" ? (j as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  const nombre = texto(b.nombre, 120);
  const responsable = texto(b.responsable, 120);
  const matricula = texto(b.matricula, 60);
  const colegio = texto(b.colegio, 120);
  const email = texto(b.email, 254).toLowerCase();
  const web = texto(b.web, 200) || null;
  const whatsapp = soloDigitos(b.whatsapp, 10, 15);
  const prov = provincia(b.provincia);

  if (nombre.length < 2) return NextResponse.json({ error: "Escribí el nombre del estudio" }, { status: 400 });
  if (responsable.length < 2) return NextResponse.json({ error: "Escribí quién va a atender los pedidos" }, { status: 400 });
  if (matricula.length < 2 || colegio.length < 2) return NextResponse.json({ error: "Completá la matrícula y el colegio" }, { status: 400 });
  if (!EMAIL.test(email)) return NextResponse.json({ error: "Revisá el mail" }, { status: 400 });
  if (!whatsapp) return NextResponse.json({ error: "Revisá el WhatsApp" }, { status: 400 });
  if (!prov) return NextResponse.json({ error: "Elegí la provincia" }, { status: 400 });
  if (b.terminos !== TERMINOS_VERSION) return NextResponse.json({ error: "Falta aceptar las condiciones" }, { status: 400 });

  if (await estudioDeLaProvincia(prov.slug)) {
    return NextResponse.json({ error: `${prov.nombre} ya tiene un estudio adherido. Elegí otra provincia o escribinos a soporte@calcular.ar para quedar primero en la lista.` }, { status: 409 });
  }

  const { data, error } = await servicio()
    .from("ca_abogados_estudios")
    .insert({ nombre, responsable, matricula, colegio, provincia: prov.slug, email, whatsapp, web, terminos_version: TERMINOS_VERSION })
    .select("id,email,nombre,provincia")
    .single();
  if (error || !data) {
    console.error("[abogados/estudio] insert:", error?.message);
    return NextResponse.json({ error: "No pudimos guardar el alta. Probá de nuevo en un minuto." }, { status: 500 });
  }
  try {
    const url = await crearCobro(data, PRECIO_PRIMER_MES);
    return NextResponse.json({ ok: true, url });
  } catch (e) {
    console.error("[abogados/estudio] cobro:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Guardamos tus datos pero MercadoPago no respondió. Probá de nuevo en un minuto." }, { status: 502 });
  }
}
