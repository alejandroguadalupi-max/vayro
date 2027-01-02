import 'server-only';
import webpush from 'web-push';
import { createAdminClient } from '@/lib/supabase/admin';
import { SITE_URL } from '@/lib/env';

const PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';
const PRIVATE = process.env.VAPID_PRIVATE_KEY ?? '';
let ready = false;

function setup() {
  if (ready) return true;
  if (!PUBLIC || !PRIVATE) return false;
  webpush.setVapidDetails(SITE_URL.startsWith('https://') ? SITE_URL : 'https://vayro-kappa.vercel.app', PUBLIC, PRIVATE);
  ready = true;
  return true;
}

export type PushMsg = { title: string; body: string; url: string; tag?: string };

/** Manda una notificación a todos los móviles de una persona. Quita las suscripciones caducadas. */
export async function pushTo(profileId: string, msg: PushMsg): Promise<number> {
  if (!setup()) return 0;
  const db = createAdminClient();
  const { data } = await db.from('push_subs').select('endpoint,p256dh,auth').eq('profile_id', profileId).limit(10);
  let sent = 0;
  const dead: string[] = [];
  await Promise.all(
    (data ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 3600, urgency: 'high' });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.endpoint);
      }
    }),
  );
  if (dead.length) await db.from('push_subs').delete().in('endpoint', dead);
  return sent;
}
