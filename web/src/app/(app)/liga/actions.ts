'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/dal';

export type LeagueState = { error?: string };

export async function createLeague(_p: LeagueState, fd: FormData): Promise<LeagueState> {
  await requireProfile();
  const name = String(fd.get('name') ?? '').trim();
  if (!name || name.length > 40) return { error: 'Ponle un nombre de hasta 40 caracteres.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_league', { p_name: name });
  if (error || !data) return { error: 'No se pudo crear la liga.' };
  if (data === 'limit') return { error: 'Ya estás en 10 ligas. Sal de alguna para crear otra.' };
  const { data: lg } = await supabase.from('leagues').select('id').eq('code', data).maybeSingle();
  revalidatePath('/liga');
  redirect(lg ? `/liga/${lg.id}?nueva=1` : '/liga');
}

const JOIN: Record<string, string> = {
  invalid: 'Ese código no existe. Revisa que esté bien escrito.',
  full: 'Esa liga ya tiene 30 personas.',
  limit: 'Ya estás en 10 ligas. Sal de alguna para unirte a otra.',
};

export async function joinLeague(_p: LeagueState, fd: FormData): Promise<LeagueState> {
  await requireProfile();
  const code = String(fd.get('code') ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z0-9]{6}$/.test(code)) return { error: 'El código tiene 6 letras o números.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('join_league', { p_code: code });
  if (error) return { error: 'No se pudo unir. Inténtalo de nuevo.' };
  if (data !== 'ok' && data !== 'already') return { error: JOIN[String(data)] ?? 'No se pudo unir.' };
  const { data: lg } = await supabase.from('leagues').select('id').eq('code', code).maybeSingle();
  revalidatePath('/liga');
  redirect(lg ? `/liga/${lg.id}` : '/liga');
}

export async function leaveLeague(fd: FormData) {
  await requireProfile();
  const supabase = await createClient();
  await supabase.rpc('leave_league', { p_league: String(fd.get('id') ?? '') });
  revalidatePath('/liga');
  redirect('/liga');
}
