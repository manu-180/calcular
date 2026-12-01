import { NextRequest, NextResponse } from "next/server";
import { ipDelPedido } from "@/lib/acceso-entrega";
import { permitido } from "@/lib/limite";
import { servicio } from "@/lib/supabase/servicio";
import { esUuid } from "@/app/api/e/protocolo";
import { CONSENTIMIENTO_VERSION, provincia, soloDigitos, tipoCaso } from "@/lib/abogados/catalogo";
import { repartir, type Pedido } from "@/lib/abogados/servidor";

export const runtime = "nodejs";

const RUTA = /^\/[a-z0-9/-]{1,80}$/;

export async function POST(req: NextRequest) {
  if (!(await permitido(`abogados:${ipDelPedido(req.headers) ?? "sin-ip"}`, 8, 3600))) {
    return NextResponse.json({ error: "Hiciste muchos pedidos seguidos. Probá en un rato." }, { status: 429 });
  }
  let b: Record<string, unknown>;
  try {
    const j = await req.json();
    b = j && typeof j === "object" ? (j as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  if (typeof b.sitio_web === "string" && b.sitio_web.length > 0) return NextResponse.json({ ok: true, estado: "nuevo" });

  const nombre = typeof b.nombre === "string" ? b.nombre.trim().replace(/\s+/g, " ") : "";
  const whatsapp = soloDigitos(b.whatsapp, 10, 15);
  const prov = provincia(b.provincia);
  const tipo = tipoCaso(b.tipo_caso);
  const calculadora = typeof b.calculadora === "string" && RUTA.test(b.calculadora) ? b.calculadora : null;
  const monto = typeof b.monto === "number" && Number.isFinite(b.monto) && b.monto >= 0 && b.monto < 1e13 ? Math.round(b.monto * 100) / 100 : null;

  if (nombre.length < 2 || nombre.length > 80) return NextResponse.json({ error: "Escribí tu nombre" }, { status: 400 });
  if (!whatsapp) return NextResponse.json({ error: "Revisá el WhatsApp: con característica, sin 0 ni 15" }, { status: 400 });
  if (!prov) return NextResponse.json({ error: "Elegí tu provincia" }, { status: 400 });
  if (!tipo) return NextResponse.json({ error: "Elegí qué te pasó" }, { status: 400 });
  if (!calculadora) return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  if (b.consentimiento !== CONSENTIMIENTO_VERSION) {
    return NextResponse.json({ error: "Para que un estudio te contacte necesitamos tu permiso" }, { status: 400 });
  }

  const { data, error } = await servicio()
    .from("ca_abogados_pedidos")
    .insert({
      nombre,
      whatsapp,
      provincia: prov.slug,
      tipo_caso: tipo.slug,
      monto,
      calculadora,
      consentimiento_version: CONSENTIMIENTO_VERSION,
      vid: esUuid(b.vid) ? b.vid : null,
    })
    .select("id,nombre,whatsapp,provincia,tipo_caso,monto,calculadora,token,creado")
    .single();
  if (error || !data) {
    console.error("[abogados/pedido] insert:", error?.message);
    return NextResponse.json({ error: "No pudimos guardar tu pedido. Probá de nuevo en un minuto." }, { status: 500 });
  }

  try {
    const r = await repartir(data as Pedido);
    return NextResponse.json({ ok: true, estado: r.estado === "nuevo" ? "nuevo" : "enviado" });
  } catch (e) {
    console.error("[abogados/pedido] reparto:", e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: true, estado: "nuevo" });
  }
}
