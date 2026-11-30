import type { FechaISO, Http, PuntoSerie } from "@/motor/tipos";

// La ΕΛΣΤΑΤ publica el ΔΤΚ mensual sólo como planilla «04. Μηνιαια Εξέλιξη Γενικου ΔΤΚ» en la página
// DKT87: bloques de años en columnas y los meses en filas. Se baja con Http.binario y se lee con
// SheetJS, importado sin pasar por webpack (sólo lo usa el cron, no el sitio).

const MESES = ["ιανουαριος", "φεβρουαριος", "μαρτιος", "απριλιος", "μαιος", "ιουνιος", "ιουλιος", "αυγουστος", "σεπτεμβριος", "οκτωβριος", "νοεμβριος", "δεκεμβριος"];
const plano = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

type Hoja = { SheetNames: string[]; Sheets: Record<string, unknown> };
type SheetJS = { read(d: Uint8Array, o: { type: "array" }): Hoja; utils: { sheet_to_json(h: unknown, o: { header: 1; raw: true }): unknown[][] } };

export async function cargarSheetJS(): Promise<SheetJS> {
  const nombre = "xlsx";
  return (await import(/* webpackIgnore: true */ nombre)) as SheetJS;
}

export function puntosDtk(X: SheetJS, bytes: Uint8Array): PuntoSerie[] {
  const wb = X.read(bytes, { type: "array" });
  const filas = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true });
  const puntos = new Map<FechaISO, number>();
  let anios: (number | null)[] = [];
  for (const fila of filas) {
    const etiqueta = typeof fila[1] === "string" ? plano(fila[1]) : "";
    if (etiqueta === "μηνας") {
      anios = fila.map((c) => (typeof c === "number" && c >= 1950 && c <= 2100 ? c : null));
      continue;
    }
    const mes = MESES.indexOf(etiqueta);
    if (mes === -1 || !anios.length) continue;
    fila.forEach((v, i) => {
      const anio = anios[i];
      if (anio && typeof v === "number" && Number.isFinite(v)) puntos.set(`${anio}-${String(mes + 1).padStart(2, "0")}-01` as FechaISO, Math.round(v * 10_000) / 10_000);
    });
  }
  return [...puntos].sort(([a], [b]) => a.localeCompare(b)).map(([fecha, valor]) => ({ fecha, valor }));
}

export async function dtkElstat(http: Http, url: string): Promise<readonly PuntoSerie[] | null> {
  if (!http.binario) return null;
  const html = await http.texto(url, { userAgentNavegador: true });
  const m = /href="([^"]+documentID=\d+[^"]*)"[^>]*>\s*04\.\s*Μηνια/.exec(html);
  if (!m) return null;
  const enlace = m[1].replace(/&amp;/g, "&");
  const puntos = puntosDtk(await cargarSheetJS(), await http.binario(enlace, { userAgentNavegador: true }));
  return puntos.length ? puntos.slice(-12) : null;
}
