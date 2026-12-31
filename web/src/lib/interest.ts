import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';

export type InterestState = { marked: boolean; mutual: boolean };

/** Ids de las personas con las que el interés es mutuo. Vacío si la migración aún no está. */
export async function myMutuals(supabase: SupabaseClient): Promise<Set<string>> {
  const { data, error } = await supabase.rpc('my_mutuals');
  if (error || !Array.isArray(data)) return new Set();
  return new Set((data as { profile_id: string }[]).map((r) => r.profile_id));
}

/** Estado del interés hacia una persona. null si la función no está disponible. */
export async function interestWith(supabase: SupabaseClient, otherId: string): Promise<InterestState | null> {
  const { data, error } = await supabase.from('interests').select('to_id').eq('to_id', otherId).maybeSingle();
  if (error) return null;
  const marked = !!data;
  return { marked, mutual: marked && (await myMutuals(supabase)).has(otherId) };
}
