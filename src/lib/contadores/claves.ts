import "server-only";
import { createHash, randomBytes } from "node:crypto";

// 32 bytes al azar: el hash sin sal alcanza porque la clave no es adivinable (no es una contraseña).
const PREFIJO = "ca_live_";
const FORMA = /^ca_live_[A-Za-z0-9_-]{43}$/;

export function nuevaClave(): { clave: string; prefijo: string; hash: string } {
  const clave = PREFIJO + randomBytes(32).toString("base64url");
  return { clave, prefijo: clave.slice(0, 12), hash: hashClave(clave) };
}

export function hashClave(clave: string): string {
  return createHash("sha256").update(clave).digest("hex");
}

export function claveDelPedido(headers: Headers): string | null {
  const auth = headers.get("authorization");
  const crudo = auth?.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : headers.get("x-api-key")?.trim();
  return crudo && FORMA.test(crudo) ? crudo : null;
}
