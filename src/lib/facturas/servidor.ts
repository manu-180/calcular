import "server-only";
import { FROM, sendSingle } from "@/lib/email";
import { servicio } from "@/lib/supabase/servicio";
import { procesarFactura, type Pendiente, type Puertos, type Resultado } from "./emitir";

const API = "https://manager.theapexweb.com/api/facturas/externa";

// Apagada hasta probarla con un cobro real: una factura emitida en ARCA no se borra.
export const facturasActivas = () => process.env.FACTURAS_ACTIVAS === "1" && !!process.env.FACTURAS_EXTERNAS_TOKEN;

export async function anotarCobro(c: { referencia: string; estudioId: string; importe: number; pagadoAt: string; concepto: string }): Promise<void> {
  const { error } = await servicio()
    .from("ca_facturas")
    .upsert(
      { referencia: c.referencia, estudio_id: c.estudioId, importe: c.importe, pagado_at: c.pagadoAt, concepto: c.concepto },
      { onConflict: "referencia", ignoreDuplicates: true },
    );
  if (error) console.error("[facturas] anotar", c.referencia, error.message);
}

const caja = (cuerpo: string) => `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;color:#1c1917">${cuerpo}</div>`;

const puertos: Puertos = {
  async pedir(p, receptor) {
    const res = await fetch(API, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.FACTURAS_EXTERNAS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ origen: "calcular", referencia: p.referencia, importe: p.importe, pagado_at: p.pagado_at, concepto: p.concepto, receptor }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`APEX respondió ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res.json();
  },
  async bajarPdf(url) {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`no pude bajar el PDF: ${res.status}`);
    return Buffer.from(await res.arrayBuffer()).toString("base64");
  },
  mandarPdf: (p, numero, content) =>
    sendSingle({
      from: FROM,
      to: [p.email],
      subject: `Tu factura C ${numero} de calcular.ar`,
      html: caja(`<p>Hola,</p><p>Te adjuntamos la factura de tu ${p.concepto}. Gracias por usar calcular.ar.</p>`),
      text: `Te adjuntamos la factura de tu ${p.concepto}. Gracias por usar calcular.ar.`,
      attachments: [{ filename: `factura-C-${numero}.pdf`, content }],
    }),
  pedirDatos: async (p) => {
    const ok = await sendSingle({
      from: FROM,
      to: [p.email],
      subject: "Nos faltan tus datos para hacerte la factura",
      html: caja(`<p>Hola,</p><p>Ya recibimos tu pago. Para mandarte la factura, cargá tu CUIT en <a href="https://calcular.ar/contadores/panel">tu cuenta</a>.</p>`),
      text: "Ya recibimos tu pago. Para mandarte la factura, cargá tu CUIT en https://calcular.ar/contadores/panel",
    });
    if (ok) await servicio().from("ca_facturas").update({ datos_pedidos_at: new Date().toISOString() }).eq("referencia", p.referencia);
    return ok;
  },
};

export async function emitirPendientes(): Promise<Record<Resultado | "errores", number>> {
  const resumen = { enviada: 0, esperando: 0, rechazada: 0, sin_datos: 0, errores: 0 };
  if (!facturasActivas()) return resumen;
  const db = servicio();
  const { data, error } = await db
    .from("ca_facturas")
    .select("referencia, importe, pagado_at, concepto, datos_pedidos_at, ca_estudios (email, factura_doc, factura_nombre, factura_condicion, factura_domicilio)")
    .is("enviada_at", null)
    .order("creada")
    .limit(50);
  if (error) throw new Error(`ca_facturas: ${error.message}`);
  for (const f of data ?? []) {
    const e = [f.ca_estudios].flat()[0];
    if (!e) continue;
    const p: Pendiente = {
      referencia: f.referencia,
      importe: Number(f.importe),
      pagado_at: new Date(f.pagado_at).toISOString(),
      concepto: f.concepto,
      email: e.email,
      doc: e.factura_doc,
      nombre: e.factura_nombre,
      condicion: e.factura_condicion,
      domicilio: e.factura_domicilio,
      pidio_datos: !!f.datos_pedidos_at,
    };
    try {
      const r = await procesarFactura(p, puertos);
      resumen[r]++;
      if (r === "rechazada") console.error("[facturas] ARCA rechazó", p.referencia);
      if (r === "enviada") await db.from("ca_facturas").update({ enviada_at: new Date().toISOString() }).eq("referencia", p.referencia);
    } catch (err) {
      resumen.errores++;
      console.error("[facturas]", p.referencia, err instanceof Error ? err.message : err);
    }
  }
  return resumen;
}
