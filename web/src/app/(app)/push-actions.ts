'use server';

import { requireProfile } from '@/lib/dal';
import { createAdminClient } from '@/lib/supabase/admin';

type Sub = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };

/** Guarda el móvil para mandarle notificaciones (se llama al activarlas y al abrir la web). */
export async function savePushSub(sub: Sub): Promise<{ ok: boolean }> {
  const me = await requireProfile();
  const endpoint = typeof sub?.endpoint === 'string' ? sub.endpoint : '';
  const p256dh = typeof sub?.keys?.p256dh === 'string' ? sub.keys.p256dh : '';
  const auth = typeof sub?.keys?.auth === 'string' ? sub.keys.auth : '';
  if (!endpoint.startsWith('https://') || endpoint.length > 1000 || !p256dh || p256dh.length > 200 || !auth || auth.length > 100) return { ok: false };
  const { error } = await createAdminClient().from('push_subs').upsert({ endpoint, profile_id: me.id, p256dh, auth }, { onConflict: 'endpoint' });
  return { ok: !error };
}

/** Deja de mandar notificaciones a este móvil. */
export async function removePushSub(endpoint: string): Promise<{ ok: boolean }> {
  const me = await requireProfile();
  if (typeof endpoint !== 'string' || !endpoint) return { ok: false };
  await createAdminClient().from('push_subs').delete().eq('endpoint', endpoint).eq('profile_id', me.id);
  return { ok: true };
}
