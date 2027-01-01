import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Las noches del grupo desaparecen 48 horas después de acabar (la noche N acaba a las 8:00 del día N+1):
 * se borran sus fotos del almacenamiento y sus mensajes. Se llama al abrir Tu grupo, sin esperar a nadie.
 * `cutoff` = primera noche que aún se conserva (hoy de fiesta − 2).
 */
export async function purgeExpiredNights(cutoff: string) {
  try {
    const admin = createAdminClient();
    const { data } = await admin.from('group_posts').select('id,photo_path').lt('night', cutoff).limit(500);
    const rows = (data ?? []) as { id: string; photo_path: string | null }[];
    if (!rows.length) return;
    const paths = rows.map((r) => r.photo_path).filter((p): p is string => !!p);
    if (paths.length) await admin.storage.from('grupo').remove(paths);
    await admin.from('group_posts').delete().in('id', rows.map((r) => r.id));
    await admin.from('group_mvp').delete().lt('night', cutoff);
  } catch {
    // Si falla, se reintenta la próxima vez.
  }
}
