import { FROM, sendSingleConReintentos } from "@/lib/email";
import { diaAR } from "@/lib/hora-argentina";
import { hoyAR } from "@/lib/hoy";
import { PRODUCTOS, rutaEntrega, type ProductoSlug } from "@/lib/mp";
import { NOVEDADES, SITIO, cambioReciente, fechaEnElSitio, type Novedad } from "@/lib/novedades";
import { servicio } from "@/lib/supabase/servicio";
import { ofertaDe } from "@/lib/suscripcion/catalogo";
import { mailEscalaParaComprador } from "@/lib/suscripcion/emails";

// Las páginas de venta prometen «te llega la versión nueva por mail, sin costo» y sólo se le mandaba al
// suscripto. Le escribe a gente que ya pagó, así que queda apagado hasta AVISO_COMPRADORES=1.
export const avisoCompradoresActivo = () => process.env.AVISO_COMPRADORES === "1";

const SERIE: Partial<Record<ProductoSlug, string>> = {
  "planilla-comercio": "comercio",
  "planilla-uocra": "uocra",
  "planilla-camioneros": "camioneros",
  "planilla-casas-particulares": "casas-particulares",
  "planilla-monotributo": "monotributo",
};
export const PRODUCTOS_CON_AVISO = Object.keys(SERIE) as ProductoSlug[];

// Encenderlo un día cualquiera no puede disparar el aviso de una escala de hace dos meses.
const DIAS_DE_NOVEDAD = 10;
const TIPO = "escala-comprador";
const DIA_MS = 86_400_000;

export type CompraAvisable = { mp_payment_id: string; producto: string; email: string | null; pagado_at: string };
export type Aviso = { email: string; slug: ProductoSlug; paymentId: string; novedad: Novedad };

const menosDias = (iso: string, dias: number) => new Date(Date.parse(`${iso}T12:00:00Z`) - dias * DIA_MS).toISOString().slice(0, 10);
const claveDe = (a: string, email: string) => `${a}|${email.trim().toLowerCase()}`;

export function novedadReciente(slug: ProductoSlug, hoy: string, novedades: readonly Novedad[] = NOVEDADES): Novedad | null {
  const serie = SERIE[slug];
  return serie ? cambioReciente(serie, hoy, DIAS_DE_NOVEDAD, novedades) : null;
}

const PAGINA = 1000;

// PostgREST corta en mil filas sin avisar: pasado ese número habría gente sin aviso, y avisos repetidos.
async function todas<T>(pagina: (desde: number, hasta: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<T[]> {
  const filas: T[] = [];
  for (;;) {
    const { data, error } = await pagina(filas.length, filas.length + PAGINA - 1);
    if (error) throw new Error(`aviso a compradores: ${error.message}`);
    filas.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGINA) return filas;
  }
}

/** Un aviso por persona y por planilla: sólo al que la bajó antes del cambio y está dentro de los doce
 *  meses de actualizaciones. `yaAvisados` lleva `novedad.id|email`; `suscriptos`, `slug|email`. */
export function elegirAvisos(e: {
  compras: readonly CompraAvisable[];
  hoy: string;
  yaAvisados: ReadonlySet<string>;
  suscriptos: ReadonlySet<string>;
  novedades?: readonly Novedad[];
}): Aviso[] {
  const limite = menosDias(e.hoy, 365);
  const vistos = new Set<string>();
  const avisos: Aviso[] = [];
  for (const c of [...e.compras].sort((a, b) => b.pagado_at.localeCompare(a.pagado_at))) {
    const slug = PRODUCTOS_CON_AVISO.find((s) => s === c.producto);
    if (!slug || !c.email) continue;
    // La última compra decide: el que volvió a comprar después del cambio ya tiene la escala nueva.
    const clave = claveDe(slug, c.email);
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    const novedad = novedadReciente(slug, e.hoy, e.novedades);
    if (!novedad) continue;
    const pago = diaAR(Date.parse(c.pagado_at));
    // El mismo día entra: los datos se publican a la noche y el que compró a la mañana bajó la escala vieja.
    if (pago < limite || pago > fechaEnElSitio(novedad)) continue;
    if (e.suscriptos.has(clave) || e.yaAvisados.has(claveDe(novedad.id, c.email))) continue;
    avisos.push({ email: c.email.trim(), slug, paymentId: c.mp_payment_id, novedad });
  }
  return avisos;
}

export type ResultadoAviso = { activo: boolean; elegidos: Record<string, number>; enviados: number; fallidos: number };

export async function avisarCompradores({ simular = false } = {}): Promise<ResultadoAviso> {
  const activo = avisoCompradoresActivo();
  const r: ResultadoAviso = { activo, elegidos: {}, enviados: 0, fallidos: 0 };
  if (!activo && !simular) return r;
  const hoy = hoyAR();
  const conNovedad = PRODUCTOS_CON_AVISO.filter((s) => novedadReciente(s, hoy));
  if (conNovedad.length === 0) return r;

  const db = servicio();
  const tope = () => AbortSignal.timeout(10_000);
  const campanias = conNovedad.map((s) => novedadReciente(s, hoy)!.id);
  const [compras, envios, subs] = await Promise.all([
    todas<CompraAvisable>((a, b) =>
      db
        .from("ca_compras")
        .select("mp_payment_id,producto,email,pagado_at")
        .in("producto", conNovedad)
        .eq("estado", "aprobado")
        .not("email", "is", null)
        .gte("pagado_at", `${menosDias(hoy, 366)}T00:00:00Z`)
        .order("mp_payment_id")
        .range(a, b)
        .abortSignal(tope()),
    ),
    todas<{ email: string; campaign_id: string }>((a, b) =>
      db.from("email_sends").select("email,campaign_id").eq("type", TIPO).in("campaign_id", campanias).order("email").order("campaign_id").range(a, b).abortSignal(tope()),
    ),
    todas<{ producto: string; email: string }>((a, b) =>
      db.from("ca_suscripciones").select("producto,email").in("estado", ["activa", "pago_rechazado"]).order("id").range(a, b).abortSignal(tope()),
    ),
  ]);

  const avisos = elegirAvisos({
    compras,
    hoy,
    yaAvisados: new Set(envios.map((x) => claveDe(String(x.campaign_id), String(x.email)))),
    suscriptos: new Set(subs.map((x) => claveDe(String(x.producto), String(x.email)))),
  });
  for (const a of avisos) r.elegidos[a.slug] = (r.elegidos[a.slug] ?? 0) + 1;
  if (simular || !process.env.RESEND_API_KEY) return r;

  for (const a of avisos) {
    // Primero se anota y después se manda: si la anotación falla no sale nada, porque sin ella el mismo
    // mail se repetiría en cada corrida.
    const fila = { email: a.email, type: TIPO, campaign_id: a.novedad.id };
    const { error } = await db.from("email_sends").insert(fila).abortSignal(tope());
    if (error) throw new Error(`email_sends no deja anotar el aviso: ${error.message}`);
    const producto = PRODUCTOS[a.slug];
    const m = mailEscalaParaComprador({
      nombre: ofertaDe(a.slug)?.nombre ?? "monotributo",
      detalle: a.novedad.detalle,
      correccion: a.novedad.tipo === "correccion",
      urlDescarga: `${SITIO}${rutaEntrega(producto, a.paymentId)}`,
    });
    if (await sendSingleConReintentos({ from: FROM, to: [a.email], subject: m.asunto, html: m.html })) r.enviados++;
    else {
      r.fallidos++;
      await db.from("email_sends").delete().match(fila).abortSignal(tope());
    }
  }
  return r;
}
