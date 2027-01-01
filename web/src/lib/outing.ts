import 'server-only';
import type { createClient } from '@/lib/supabase/server';

type DB = Awaited<ReturnType<typeof createClient>>;

/**
 * Salir y Tu grupo van conectados: a dónde sales una noche es lo mismo en los dos sitios.
 * - Al apuntarte en Salir (o quitarlo), se marca igual en todos tus grupos.
 * - Al decir en un grupo a dónde sales (o que no sales), se guarda tu plan de Salir
 *   (con la visibilidad que ya tenías, o «solo mi grupo» si es nuevo) y se marca en tus otros grupos.
 */
export async function syncOuting(db: DB, me: string, night: string, venue: string | null, opts: { plan: boolean }) {
  const lg = await db.rpc('my_leagues');
  const ids = ((lg.error ? [] : lg.data ?? []) as { id: string }[]).map((l) => l.id);
  await Promise.all(ids.map((id) => db.rpc('group_vote', { p_league: id, p_night: night, p_venue: venue }).then(() => undefined, () => undefined)));
  if (!opts.plan) return;
  if (!venue) {
    await db.rpc('clear_plan', { p_night: night }).then(() => undefined, () => undefined);
    return;
  }
  const cur = await db.from('plans').select('visibility').eq('profile_id', me).eq('night', night).maybeSingle();
  const vis = (cur.data as { visibility?: string } | null)?.visibility ?? 'friends';
  await db.rpc('set_plan', { p_night: night, p_venue: venue, p_vis: vis }).then(() => undefined, () => undefined);
}
