// Después de que la corrida de ediciones publicó un cambio: espera a que el deploy lo sirva, reenvía el
// sitemap a Search Console y deja las líneas en el tablero de Kairo. Sólo node, sin npm ci.
// Uso: node scripts/ediciones/avisar.mjs <dir-salida>   (GSC_SERVICE_ACCOUNT_JSON, KAIRO_TOKEN)
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

const dir = process.argv[2];
const cambio = readFileSync(path.join(dir, "cambio.txt"), "utf8").trim();
const kairo = JSON.parse(readFileSync(path.join(dir, "kairo.json"), "utf8"));
const SITEMAP = "https://calcularya.com/sitemap.xml";
const PROPIEDAD = "sc-domain:calcularya.com";

async function esperarDeploy() {
  const [accion, m] = cambio.split(" ");
  if (!m) return true;
  const buscado = `https://calcularya.com/${m}/sitemap.xml`;
  for (let i = 0; i < 30; i++) {
    const xml = await fetch(`${SITEMAP}?v=${Date.now()}`, { cache: "no-store" }).then((r) => r.text()).catch(() => "");
    const esta = xml.includes(buscado);
    if ((accion === "promover" && esta) || (accion === "revertir" && !esta)) return true;
    await new Promise((r) => setTimeout(r, 60_000));
  }
  return false;
}

async function token() {
  const sa = JSON.parse(process.env.GSC_SERVICE_ACCOUNT_JSON);
  const ahora = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const sinFirma = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/webmasters", aud: "https://oauth2.googleapis.com/token", iat: ahora, exp: ahora + 3600 })}`;
  const firma = createSign("RSA-SHA256").update(sinFirma).sign(sa.private_key, "base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${sinFirma}.${firma}` }),
  });
  return (await r.json()).access_token;
}

let fallas = 0;
if (cambio.startsWith("promover") || cambio.startsWith("revertir")) {
  const listo = await esperarDeploy();
  console.log(listo ? "El sitemap en vivo ya refleja el cambio." : "::warning::El sitemap en vivo no cambió en 30 min: lo reenvío igual.");
  const r = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(PROPIEDAD)}/sitemaps/${encodeURIComponent(SITEMAP)}`, { method: "PUT", headers: { Authorization: `Bearer ${await token()}` } });
  console.log(`Sitemap reenviado: HTTP ${r.status}`);
  if (r.status >= 300) fallas++;
}

for (const k of kairo) {
  const cuerpo = { proyecto: "calcular", tipo: k.tipo, titulo: k.titulo, detalle: k.detalle, clave_origen: k.clave, creado_por: "ediciones-calcularya", ...(k.hecho ? { estado: "hecho" } : {}) };
  const r = await fetch(process.env.KAIRO_ANOTAR_URL || "https://manager.theapexweb.com/api/kairo/anotar", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.KAIRO_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  console.log(`Kairo ${k.clave}: HTTP ${r.status}`);
  if (!r.ok && r.status !== 409) fallas++;
}
process.exit(fallas ? 1 : 0);
