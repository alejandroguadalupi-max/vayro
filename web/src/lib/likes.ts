import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';

export type Likes = Map<string, { mutual: boolean }>;

/** Mis ❤️ (y cuáles son mutuos). Vacío si la migración aún no está. */
export async function myLikes(supabase: SupabaseClient): Promise<Likes> {
  const r = await supabase.rpc('my_likes');
  if (!r.error && Array.isArray(r.data)) return new Map((r.data as { profile_id: string; mutual: boolean }[]).map((x) => [x.profile_id, { mutual: x.mutual }]));
  // Sin la última migración: lo que hay en interests + my_mutuals.
  const [mine, mut] = await Promise.all([supabase.from('interests').select('to_id'), supabase.rpc('my_mutuals')]);
  const m = new Set(((mut.data ?? []) as { profile_id: string }[]).map((x) => x.profile_id));
  return new Map(((mine.data ?? []) as { to_id: string }[]).map((x) => [x.to_id, { mutual: m.has(x.to_id) }]));
}
