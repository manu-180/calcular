import { shellTransaccional } from "@/lib/email";
import { LIQUIDADOR } from "@/data/liquidador-casas";
import type { LiquidacionFinal, ReciboMes } from "@/lib/liquidador/motor";

const BASE = "https://calcular.ar";
const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const pesos = (n: number) => `$${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const precio = `$${LIQUIDADOR.precioMensual.toLocaleString("es-AR")}`;

function boton(url: string, texto: string): string {
  return `<table cellpadding="0" cellspacing="0" style="margin:8px 0 20px;"><tr><td style="background:#059669;border-radius:8px;padding:13px 26px;">
<a href="${esc(url)}" style="color:#fff;font-size:15px;font-weight:600;text-decoration:none;">${texto}</a></td></tr></table>`;
}

function filas(r: ReciboMes): string {
  return r.conceptos
    .map((c) => `<tr><td style="padding:8px 0;border-bottom:1px solid #f0f0f2;font-size:14px;color:#111827;">${esc(c.concepto)}<br><span style="font-size:12px;color:#6b7280;">${esc(c.detalle)}</span></td>
<td style="padding:8px 0;border-bottom:1px solid #f0f0f2;font-size:14px;color:#111827;text-align:right;white-space:nowrap;">${pesos(c.importe)}</td></tr>`)
    .join("");
}

export type MailLiq = { asunto: string; html: string; texto: string };

const PIE = `Recibís este mail porque usás el liquidador de casas particulares de <a href="${BASE}${LIQUIDADOR.ruta}" style="color:#059669;">calcular.ar</a>. Lo cancelás cuando quieras desde tu panel.`;

/**
 * El mail de cada mes (y el del primer recibo gratis). `enlace` es el link mágico al panel: sin clave.
 * `gratis` cambia el cierre por la invitación a suscribirse.
 */
export function mailRecibo(o: { trabajadora: string; recibo: ReciboMes; enlace: string; gratis: boolean }): MailLiq {
  const r = o.recibo;
  const nombre = esc(o.trabajadora);
  const sac = r.sac ? `<p style="margin:0 0 12px;font-size:14px;color:#065f46;"><strong>Este mes incluye el aguinaldo</strong> (${pesos(r.sac.importe)}). Corresponde pagarlo el último día de trabajo del mes.</p>` : "";
  const avisos = r.avisos.length
    ? `<ul style="margin:0 0 20px;padding-left:18px;font-size:13px;color:#4b5563;line-height:1.6;">${r.avisos.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>`
    : "";
  const cierre = o.gratis
    ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 0;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;"><tr><td style="padding:16px 20px;">
<p style="margin:0 0 6px;font-size:15px;font-weight:600;color:#065f46;">¿Querés que te llegue solo todos los meses?</p>
<p style="margin:0 0 12px;font-size:14px;color:#047857;line-height:1.6;">Con la suscripción (${precio} por mes, por Mercado Pago) te mandamos cada mes el recibo con la escala nueva, el aguinaldo y las vacaciones cuando tocan, y el aviso de ARCA. Se cancela con un toque desde el panel.</p>
${boton(o.enlace, "Activar el envío mensual →")}
</td></tr></table>`
    : `<p style="margin:0;font-size:13px;color:#6b7280;">Tus recibos anteriores y la liquidación final, si la necesitás, están en <a href="${esc(o.enlace)}" style="color:#059669;">tu panel</a>.</p>`;

  const html = shellTransaccional(
    `<p style="margin:0 0 4px;font-size:13px;color:#6b7280;">Recibo de ${esc(r.periodoTexto)}</p>
<h2 style="margin:0 0 4px;font-size:26px;color:#111827;">${pesos(r.total)}</h2>
<p style="margin:0 0 20px;font-size:14px;color:#374151;">es lo que le corresponde cobrar a <strong>${nombre}</strong>. El recibo en PDF va adjunto, listo para imprimir y firmar.</p>
${sac}
<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">${filas(r)}</table>
<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#fafafa;border:1px solid #e5e7eb;border-radius:10px;"><tr><td style="padding:14px 18px;">
<p style="margin:0 0 4px;font-size:13px;color:#6b7280;">Aportes, contribuciones y ART a ARCA</p>
<p style="margin:0;font-size:16px;font-weight:600;color:#111827;">${pesos(r.aportes.total)} · vencen el ${esc(r.aportes.venceTexto)}</p>
<p style="margin:6px 0 0;font-size:12px;color:#6b7280;">No se descuentan del sueldo. Se pagan con el VEP de ARCA. Te recordamos la fecha unos días antes.</p>
</td></tr></table>
${avisos}
${cierre}`,
    PIE,
  );
  const texto = [
    `Recibo de ${r.periodoTexto}: ${pesos(r.total)} para ${o.trabajadora}.`,
    ...r.conceptos.map((c) => `- ${c.concepto}: ${pesos(c.importe)} (${c.detalle})`),
    `Aportes a ARCA: ${pesos(r.aportes.total)}, vencen el ${r.aportes.venceTexto}.`,
    ...r.avisos,
    "",
    o.gratis ? `Activá el envío mensual (${precio} por mes): ${o.enlace}` : `Tu panel: ${o.enlace}`,
  ].join("\n");
  return { asunto: `Recibo de ${r.periodoTexto} de ${o.trabajadora}: ${pesos(r.total)}`, html, texto };
}

export function mailAvisoAportes(o: { trabajadora: string; recibo: ReciboMes; enlace: string }): MailLiq {
  const r = o.recibo;
  const html = shellTransaccional(
    `<h2 style="margin:0 0 8px;font-size:22px;color:#111827;">El ${esc(r.aportes.venceTexto)} vencen los aportes de ${esc(o.trabajadora)}</h2>
<p style="margin:0 0 16px;font-size:15px;color:#374151;line-height:1.6;">Son <strong>${pesos(r.aportes.total)}</strong> por ${esc(r.periodoTexto)} (obra social, jubilación y ART). Se pagan generando el VEP en el sitio de ARCA, sección Casas Particulares. Pasada la fecha corren intereses.</p>
${boton("https://www.arca.gob.ar/casasparticulares/", "Ir a Casas Particulares en ARCA →")}
<p style="margin:0;font-size:13px;color:#6b7280;">El recibo del mes está en <a href="${esc(o.enlace)}" style="color:#059669;">tu panel</a>.</p>`,
    PIE,
  );
  return {
    asunto: `Vencen los aportes de ${o.trabajadora}: ${pesos(r.aportes.total)} hasta el ${r.aportes.venceTexto}`,
    html,
    texto: `Los aportes de ${o.trabajadora} por ${r.periodoTexto} (${pesos(r.aportes.total)}) vencen el ${r.aportes.venceTexto}. Se pagan con el VEP de ARCA: https://www.arca.gob.ar/casasparticulares/\nTu panel: ${o.enlace}`,
  };
}

export function mailLiquidacionFinal(o: { trabajadora: string; lf: LiquidacionFinal; enlace: string }): MailLiq {
  const html = shellTransaccional(
    `<p style="margin:0 0 4px;font-size:13px;color:#6b7280;">Liquidación final</p>
<h2 style="margin:0 0 4px;font-size:26px;color:#111827;">${pesos(o.lf.total)}</h2>
<p style="margin:0 0 20px;font-size:14px;color:#374151;">para <strong>${esc(o.trabajadora)}</strong>. El PDF va adjunto. ${o.lf.avisos.map(esc).join(" ")}</p>
<p style="margin:0;font-size:13px;color:#6b7280;">Queda guardada en <a href="${esc(o.enlace)}" style="color:#059669;">tu panel</a>.</p>`,
    PIE,
  );
  return { asunto: `Liquidación final de ${o.trabajadora}: ${pesos(o.lf.total)}`, html, texto: `Liquidación final de ${o.trabajadora}: ${pesos(o.lf.total)}. PDF adjunto. Panel: ${o.enlace}` };
}
