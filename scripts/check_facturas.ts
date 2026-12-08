import assert from "node:assert/strict";
import { receptorDe } from "../src/lib/facturas/receptor";
import { procesarFactura, type Pendiente } from "../src/lib/facturas/emitir";

const ok = receptorDe({ doc: "20-12345678-6", nombre: " Estudio Sur ", condicion: "monotributo", domicilio: "" });
assert.deepEqual(ok, { ok: true, receptor: { doc_tipo: 80, doc_nro: "20123456786", razon_social: "Estudio Sur", condicion_iva: "monotributo", domicilio: null } });
assert.equal(receptorDe({ doc: "20-12345678-5", nombre: "Ana", condicion: "monotributo" }).ok, false);
assert.equal(receptorDe({ doc: "29405556", nombre: "Ana", condicion: "responsable_inscripto" }).ok, false);
assert.equal(receptorDe({ doc: "29405556", nombre: "Ana", condicion: "consumidor_final" }).ok, true);
assert.equal(receptorDe({ doc: null, nombre: null, condicion: null }).ok, false);

const base: Pendiente = {
  referencia: "mpsub-1", importe: 9000, pagado_at: "2026-12-08T10:00:00.000Z", concepto: "Plan Contadores", email: "a@b.com",
  doc: "20123456786", nombre: "Estudio Sur", condicion: "monotributo", domicilio: null, pidio_datos: false,
};

async function correr(p: Pendiente, estado: Record<string, unknown>) {
  const hechos: string[] = [];
  const r = await procesarFactura(p, {
    pedir: async () => (hechos.push("pedir"), estado as never),
    bajarPdf: async () => "UERG",
    mandarPdf: async () => (hechos.push("mail"), true),
    pedirDatos: async () => (hechos.push("datos"), true),
  });
  return { r, hechos };
}

async function main() {
  assert.deepEqual(await correr(base, { estado: "pendiente", numero: null, pdf_url: null }), { r: "esperando", hechos: ["pedir"] });
  assert.deepEqual(await correr(base, { estado: "enviada", numero: "00002-00000009", pdf_url: "https://x/f.pdf" }), { r: "enviada", hechos: ["pedir", "mail"] });
  assert.deepEqual(await correr(base, { estado: "rechazada", numero: null, pdf_url: null }), { r: "rechazada", hechos: ["pedir"] });
  assert.deepEqual(await correr({ ...base, doc: null }, {}), { r: "sin_datos", hechos: ["datos"] });
  assert.deepEqual(await correr({ ...base, doc: null, pidio_datos: true }, {}), { r: "sin_datos", hechos: [] });
  console.log("OK facturas");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
