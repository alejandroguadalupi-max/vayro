import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

export type NoticeKind = 'request' | 'accepted' | 'mutual' | 'play' | 'memory' | 'achievement' | 'reminder' | 'system';

export type Notice = { profileId: string; kind: NoticeKind; title: string; body?: string; href?: string };

/**
 * Único punto por el que se crean avisos. Hoy solo los guarda para la campana de la web;
 * cuando haya correo propio, aquí se decide qué tipos se mandan también por email
 * (respetando las preferencias del usuario), sin tocar el resto del código.
 * Nunca lanza: un aviso que falla no debe romper la acción principal.
 */
export async function notify(n: Notice | Notice[]): Promise<void> {
  const list = (Array.isArray(n) ? n : [n]).map((x) => ({
    profile_id: x.profileId,
    kind: x.kind,
    title: x.title.slice(0, 120),
    body: (x.body ?? '').slice(0, 300),
    href: x.href?.startsWith('/') ? x.href.slice(0, 200) : '',
  }));
  if (!list.length) return;
  try {
    await createAdminClient().from('notifications').insert(list);
  } catch {
    // Sin tabla (migración pendiente) o error puntual: la acción principal sigue.
  }
}

export const firstName = (displayName: string | null | undefined, handle: string) => (displayName || '').split(' ')[0] || handle;
