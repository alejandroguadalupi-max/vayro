'use server';

import { getUserId } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import type { Pulse } from '@/lib/live';

const EMPTY: Pulse = { notifications: 0, latest: [], messages: [], invites: [], requests: [] };

/** Todo lo nuevo para el usuario: lo consulta la web cada pocos segundos y al llegar un evento en tiempo real. */
export async function pulse(): Promise<Pulse | null> {
  if (!(await getUserId())) return null;
  const supabase = await createClient();
  // Si a tu grupo le toca ya la foto sorpresa, crea el aviso (una vez) antes de leer lo nuevo.
  await supabase.rpc('group_moment_tick').then(() => undefined, () => undefined);
  const { data, error } = await supabase.rpc('vy_pulse');
  if (!error && data) return { ...EMPTY, ...(data as Partial<Pulse>) };
  // Sin la última migración: al menos el contador de avisos.
  const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
  return { ...EMPTY, notifications: count ?? 0 };
}
