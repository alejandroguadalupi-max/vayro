import 'server-only';
import { headers } from 'next/headers';

/** IP del cliente según el proxy de la plataforma (Vercel u otro). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '0.0.0.0';
}
