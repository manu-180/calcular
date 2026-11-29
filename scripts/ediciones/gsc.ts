import { createSign } from "node:crypto";

export const PROPIEDAD = "sc-domain:calcularya.com";
const API = "https://www.googleapis.com/webmasters/v3";

export async function tokenGoogle(crudo: string): Promise<string> {
  const sa = JSON.parse(crudo) as { client_email: string; private_key: string };
  const ahora = Math.floor(Date.now() / 1000);
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const sinFirma = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/webmasters",
    aud: "https://oauth2.googleapis.com/token",
    iat: ahora,
    exp: ahora + 3600,
  })}`;
  const firma = createSign("RSA-SHA256").update(sinFirma).sign(sa.private_key, "base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${sinFirma}.${firma}` }),
  });
  const j = (await r.json()) as { access_token?: string; error?: string };
  if (!j.access_token) throw new Error(`token de Google: ${j.error ?? r.status}`);
  return j.access_token;
}

export interface Fila {
  keys: string[];
  clicks: number;
  impressions: number;
}

export async function consulta(token: string, cuerpo: Record<string, unknown>): Promise<Fila[]> {
  const filas: Fila[] = [];
  for (let startRow = 0; ; startRow += 25000) {
    const r = await fetch(`${API}/sites/${encodeURIComponent(PROPIEDAD)}/searchAnalytics/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ ...cuerpo, rowLimit: 25000, startRow }),
    });
    if (!r.ok) throw new Error(`Search Console: ${r.status} ${(await r.text()).slice(0, 300)}`);
    const rows = ((await r.json()) as { rows?: Fila[] }).rows ?? [];
    filas.push(...rows);
    if (rows.length < 25000) break;
  }
  return filas;
}

/** Primer segmento del path: el código de la edición ("bo", "dz-ar"), o "global" para la home. */
export function edicionDeUrl(url: string): string {
  const seg = new URL(url).pathname.split("/").filter(Boolean)[0];
  return seg && /^[a-z]{2}(-[a-z]{2})?$/.test(seg) ? seg : "global";
}

/** Clics e impresiones por edición entre dos fechas. */
export async function porEdicion(token: string, desde: string, hasta: string): Promise<Map<string, { clics: number; impresiones: number }>> {
  const m = new Map<string, { clics: number; impresiones: number }>();
  for (const f of await consulta(token, { startDate: desde, endDate: hasta, dimensions: ["page"] })) {
    const e = edicionDeUrl(f.keys[0]);
    const a = m.get(e) ?? { clics: 0, impresiones: 0 };
    a.clics += f.clicks;
    a.impresiones += f.impressions;
    m.set(e, a);
  }
  return m;
}

/** Impresiones del sitio por día (Search Console va 2-3 días atrasado). */
export async function impresionesPorDia(token: string, desde: string, hasta: string): Promise<Map<string, number>> {
  const m = new Map<string, number>();
  for (const f of await consulta(token, { startDate: desde, endDate: hasta, dimensions: ["date"] })) m.set(f.keys[0], f.impressions);
  return m;
}

/** true si Google tiene la URL en el índice. */
export async function indexada(token: string, url: string): Promise<boolean | null> {
  const r = await fetch("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ inspectionUrl: url, siteUrl: PROPIEDAD }),
  });
  if (!r.ok) return null;
  const j = (await r.json()) as { inspectionResult?: { indexStatusResult?: { verdict?: string } } };
  return j.inspectionResult?.indexStatusResult?.verdict === "PASS";
}

export async function reenviarSitemap(token: string, sitemap: string): Promise<number> {
  const r = await fetch(`${API}/sites/${encodeURIComponent(PROPIEDAD)}/sitemaps/${encodeURIComponent(sitemap)}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
  });
  return r.status;
}
