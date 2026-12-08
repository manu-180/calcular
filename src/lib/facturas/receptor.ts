// Mismas reglas que receptorDe de apex_manager (src/lib/facturas/datos.ts), que es quien emite: si acá
// pasara algo que allá no, la factura quedaría pedida para siempre con un 400.
export const CONDICIONES = [
  ["monotributo", "Monotributo"],
  ["responsable_inscripto", "Responsable Inscripto"],
  ["consumidor_final", "Consumidor Final"],
  ["exento", "Exento"],
] as const;

export type DatosCargados = { doc: string | null; nombre: string | null; condicion: string | null; domicilio?: string | null };

export type Receptor = { doc_tipo: number; doc_nro: string; razon_social: string; condicion_iva: string; domicilio: string | null };

function cuitValido(nro: string): boolean {
  const suma = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((s, p, i) => s + p * Number(nro[i]), 0);
  const resto = 11 - (suma % 11);
  return (resto === 11 ? 0 : resto === 10 ? 9 : resto) === Number(nro[10]);
}

export function receptorDe(d: DatosCargados): { ok: true; receptor: Receptor } | { ok: false; error: string } {
  const nro = (d.doc ?? "").replace(/\D/g, "");
  const nombre = (d.nombre ?? "").trim().slice(0, 150);
  const condicion = d.condicion ?? "";
  const esDni = nro.length === 7 || nro.length === 8;
  if (!esDni && !(nro.length === 11 && cuitValido(nro))) return { ok: false, error: "Revisá el CUIT o DNI: el número no es válido." };
  if (nombre.length < 2) return { ok: false, error: "Poné el nombre o la razón social." };
  if (!CONDICIONES.some(([id]) => id === condicion)) return { ok: false, error: "Elegí tu condición frente al IVA." };
  if (esDni && condicion !== "consumidor_final") return { ok: false, error: "Con DNI sólo se factura a consumidor final. Poné tu CUIT." };
  return {
    ok: true,
    receptor: { doc_tipo: esDni ? 96 : 80, doc_nro: nro, razon_social: nombre, condicion_iva: condicion, domicilio: d.domicilio?.trim().slice(0, 300) || null },
  };
}
