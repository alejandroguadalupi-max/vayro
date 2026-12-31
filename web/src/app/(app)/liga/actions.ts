'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';

export type LeagueState = { error?: string };

const JOIN_ERR: Record<string, string> = {
  invalid: 'Ese código no existe. Revisa que esté bien escrito.',
  full: 'Esa liga ya está llena (30 personas).',
  limit: 'Ya estás en 10 ligas: sal de alguna para entrar en otra.',
};

export async function createLeague(_p: LeagueState, fd: FormData): Promise<LeagueState> {
  await requireProfile();
  const name = String(fd.get('name') ?? '').trim().slice(0, 40);
  if (!name) return { error: 'Ponle un nombre a la liga.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_league', { p_name: name });
  if (error || !data) return { error: 'No se pudo crear la liga.' };
  if (data === 'limit') return { error: JOIN_ERR.limit };
  revalidatePath('/liga');
  redirect(`/liga?codigo=${data}`);
}

export async function joinLeague(_p: LeagueState, fd: FormData): Promise<LeagueState> {
  await requireProfile();
  const code = String(fd.get('code') ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (code.length !== 6) return { error: 'El código tiene 6 letras y números.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('join_league', { p_code: code });
  if (error) return { error: 'No se pudo entrar en la liga.' };
  if (data !== 'ok' && data !== 'already') return { error: JOIN_ERR[data as string] ?? 'No se pudo entrar en la liga.' };
  revalidatePath('/liga');
  redirect(`/liga?codigo=${code}`);
}

export async function leaveLeague(fd: FormData) {
  await requireProfile();
  const supabase = await createClient();
  await supabase.rpc('leave_league', { p_league: String(fd.get('id') ?? '') });
  revalidatePath('/liga');
  redirect('/liga');
}
