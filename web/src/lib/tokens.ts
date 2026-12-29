import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

// Firma corta para saber que alguien llegó a un perfil tocando la funda o escaneando el QR.
// No es autenticación: es fricción contra el spam para la opción "solo tras un toque".

const TTL_MS = 2 * 60 * 60 * 1000;

function secret(): string {
  const s = process.env.TAP_SECRET;
  if (!s || s.length < 32) throw new Error('TAP_SECRET debe tener al menos 32 caracteres.');
  return s;
}

const sign = (data: string) => createHmac('sha256', secret()).update(data).digest('base64url').slice(0, 22);

export function signTapToken(profileId: string, now = Date.now()): string {
  const ts = now.toString(36);
  return `${ts}.${sign(`tap:${profileId}:${ts}`)}`;
}

export function verifyTapToken(profileId: string, token: string | null | undefined, now = Date.now()): boolean {
  if (!token) return false;
  const [ts, sig] = token.split('.');
  if (!ts || !sig) return false;
  const issued = parseInt(ts, 36);
  if (!Number.isFinite(issued) || issued > now + 60_000 || now - issued > TTL_MS) return false;
  const expected = Buffer.from(sign(`tap:${profileId}:${ts}`));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Huella de IP con clave: permite limitar abusos y bloquear sin guardar la IP. */
export function ipHash(ip: string): string {
  return createHmac('sha256', secret()).update(`ip:${ip}`).digest('hex').slice(0, 32);
}
