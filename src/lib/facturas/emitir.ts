import { receptorDe, type DatosCargados, type Receptor } from "./receptor";

export type Pendiente = DatosCargados & {
  referencia: string;
  importe: number;
  pagado_at: string;
  concepto: string;
  email: string;
  pidio_datos: boolean;
};

export type EstadoApex = { estado: string; numero: string | null; pdf_url: string | null };

export type Puertos = {
  pedir: (p: Pendiente, receptor: Receptor) => Promise<EstadoApex>;
  bajarPdf: (url: string) => Promise<string>;
  mandarPdf: (p: Pendiente, numero: string, pdfBase64: string) => Promise<boolean>;
  pedirDatos: (p: Pendiente) => Promise<boolean>;
};

export type Resultado = "enviada" | "esperando" | "rechazada" | "sin_datos";

// El POST de APEX es idempotente por referencia y devuelve el estado actual: se repite en cada pasada
// hasta que trae el PDF.
export async function procesarFactura(p: Pendiente, puertos: Puertos): Promise<Resultado> {
  const r = receptorDe(p);
  if (!r.ok) {
    if (!p.pidio_datos) await puertos.pedirDatos(p);
    return "sin_datos";
  }
  const e = await puertos.pedir(p, r.receptor);
  if (e.estado === "rechazada") return "rechazada";
  if (!e.pdf_url || !e.numero) return "esperando";
  return (await puertos.mandarPdf(p, e.numero, await puertos.bajarPdf(e.pdf_url))) ? "enviada" : "esperando";
}
