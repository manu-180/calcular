import { shellTransaccional } from "@/lib/email";
import type { Plan } from "./catalogo";

const VERDE = "#059669";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function boton(href: string, texto: string): string {
  return `<table cellpadding="0" cellspacing="0" style="margin:0 0 20px;">
  <tr><td style="background:${VERDE};border-radius:8px;padding:14px 28px;">
    <a href="${esc(href)}" style="color:#fff;font-size:16px;font-weight:600;text-decoration:none;">${texto}</a>
  </td></tr>
</table>`;
}

function pie(urlBaja: string): string {
  return `Recibís este mail porque estás suscripto a una planilla de <a href="https://calcular.ar" style="color:${VERDE};">calcular.ar</a>.
      <a href="${esc(urlBaja)}" style="color:#6b7280;text-decoration:underline;">Dar de baja la suscripción</a>`;
}

const pesos = (n: number) => `$${n.toLocaleString("es-AR")}`;

export type DatosMail = {
  nombre: string;
  titulo: string;
  plan: Plan;
  monto: number;
  ultimaEscala: string;
  urlDescarga: string;
  urlBaja: string;
};

export function mailBienvenida(d: DatosMail): { asunto: string; html: string } {
  const cada = d.plan === "anual" ? "por año" : "por mes";
  return {
    asunto: `Tu planilla de ${d.nombre}, siempre al día`,
    html: shellTransaccional(
      `
<h2 style="margin:0 0 12px;font-size:22px;color:#111827;">Listo, ya estás suscripto</h2>
<p style="margin:0 0 20px;font-size:15px;color:#374151;line-height:1.6;">
  Acá tenés la <strong>${esc(d.titulo)}</strong> con la escala cargada hasta <strong>${esc(d.ultimaEscala.toLowerCase())}</strong>.
</p>
${boton(d.urlDescarga, "Descargar la planilla (.xlsx) →")}
<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;">
  <tr><td style="padding:16px 20px;">
    <p style="margin:0 0 6px;font-size:15px;font-weight:600;color:#065f46;">No tenés que hacer nada más</p>
    <p style="margin:0;font-size:14px;color:#047857;line-height:1.6;">
      Cada vez que se firma una escala nueva de ${esc(d.nombre)}, te llega a este mail la planilla ya actualizada.
    </p>
  </td></tr>
</table>
<p style="margin:0;font-size:14px;color:#6b7280;line-height:1.6;">
  Plan ${d.plan}: ${pesos(d.monto)} ${cada} por MercadoPago. Te das de baja con un toque desde el pie de cualquier mail.
</p>`,
      pie(d.urlBaja),
    ),
  };
}

/** `correccion`: qué estaba mal, cuando lo que cambió no es un aumento sino un error nuestro. */
export function mailNuevaEscala(d: DatosMail, correccion: string | null = null): { asunto: string; html: string } {
  const parrafo = (html: string) => `<p style="margin:0 0 20px;font-size:15px;color:#374151;line-height:1.6;">${html}</p>`;
  const planilla = `<strong>${esc(d.titulo)}</strong>`;
  const hasta = `<strong>${esc(d.ultimaEscala.toLowerCase())}</strong>`;
  return {
    asunto: correccion ? `Corregimos la planilla de ${d.nombre}: bajala de nuevo` : `Escala nueva de ${d.nombre}: tu planilla ya está actualizada`,
    html: shellTransaccional(
      `
<h2 style="margin:0 0 12px;font-size:22px;color:#111827;">${correccion ? `Corregimos la planilla de ${esc(d.nombre)}` : `Hay una escala nueva de ${esc(d.nombre)}`}</h2>
${
  correccion
    ? `${parrafo(esc(correccion))}
${parrafo(`Tu ${planilla} ya está corregida y tiene la escala cargada hasta ${hasta}.`)}`
    : parrafo(`Tu ${planilla} ya la tiene cargada hasta ${hasta}. Bajala y liquidá con los números nuevos.`)
}
${boton(d.urlDescarga, "Descargar la planilla actualizada →")}
<p style="margin:0;font-size:14px;color:#6b7280;line-height:1.6;">
  La fuente oficial y la fecha de cada escala están en la hoja «Fuentes» del archivo.
</p>`,
      pie(d.urlBaja),
    ),
  };
}

export function mailEscalaParaComprador(d: { nombre: string; detalle: string; correccion: boolean; urlDescarga: string }): { asunto: string; html: string } {
  return {
    asunto: d.correccion ? `Corregimos la planilla de ${d.nombre}: bajala de nuevo` : `Escala nueva de ${d.nombre}: tu planilla ya está actualizada`,
    html: shellTransaccional(
      `
<h2 style="margin:0 0 12px;font-size:22px;color:#111827;">${d.correccion ? `Corregimos la planilla de ${esc(d.nombre)}` : `Tu planilla de ${esc(d.nombre)} ya tiene la escala nueva`}</h2>
<p style="margin:0 0 20px;font-size:15px;color:#374151;line-height:1.6;">${esc(d.detalle)}</p>
${boton(d.urlDescarga, "Bajar la planilla actualizada →")}
<p style="margin:0;font-size:14px;color:#6b7280;line-height:1.6;">
  Está incluido en tu compra: tenés 12 meses de actualizaciones sin pagar de nuevo. Si ya habías cargado datos en el
  archivo anterior, copialos al nuevo.
</p>`,
      `Recibís este mail porque compraste esta planilla en <a href="https://calcular.ar" style="color:${VERDE};">calcular.ar</a>.
      ¿No querés más avisos? Respondé este mail y te sacamos de la lista.`,
    ),
  };
}

export function mailPagoRechazado(d: DatosMail & { urlTarjeta: string }): { asunto: string; html: string } {
  return {
    asunto: `No pudimos cobrar tu suscripción a la planilla de ${d.nombre}`,
    html: shellTransaccional(
      `
<h2 style="margin:0 0 12px;font-size:22px;color:#111827;">MercadoPago rechazó el cobro</h2>
<p style="margin:0 0 20px;font-size:15px;color:#374151;line-height:1.6;">
  Pasa cuando la tarjeta venció, cambió o no tenía saldo. MercadoPago lo vuelve a intentar en los próximos días
  y mientras tanto tu planilla sigue bajando. Si cambiaste la tarjeta, cargá la nueva acá:
</p>
${boton(d.urlTarjeta, "Actualizar el medio de pago →")}
<p style="margin:0;font-size:14px;color:#6b7280;line-height:1.6;">
  ¿Preferís no seguir? No hagas nada o date de baja desde el pie de este mail.
</p>`,
      pie(d.urlBaja),
    ),
  };
}
