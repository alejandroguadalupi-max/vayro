'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';

export type LeagueState = { error?: string };

const JOIN_ERR: Record<string, string> = {
  invalid: 'Ese código no existe. Revisa que esté bien escrito.',
  full: 'Ese grupo ya está lleno (30 personas).',
  limit: 'Ya estás en 10 grupos: sal de alguno para entrar en otro.',
};

export async function createLeague(_p: LeagueState, fd: FormData): Promise<LeagueState> {
  await requireProfile();
  const name = String(fd.get('name') ?? '').trim().slice(0, 40);
  if (!name) return { error: 'Ponle un nombre al grupo.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_league', { p_name: name });
  if (error || !data) return { error: 'No se pudo crear el grupo.' };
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
  if (error) return { error: 'No se pudo entrar en el grupo.' };
  if (data !== 'ok' && data !== 'already') return { error: JOIN_ERR[data as string] ?? 'No se pudo entrar en el grupo.' };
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

/** Votar a dónde salís esa noche (o quitar tu voto con venue = null). */
export async function groupVote(league: string, night: string, venue: string | null): Promise<{ ok: boolean; error?: string }> {
  await requireProfile();
  if (!/^[0-9a-f-]{36}$/i.test(league) || !/^\d{4}-\d{2}-\d{2}$/.test(night)) return { ok: false, error: 'No se pudo votar.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('group_vote', { p_league: league, p_night: night, p_venue: venue });
  if (error) return { ok: false, error: 'Falta un paso en la base de datos para poder votar.' };
  if (data !== 'ok') return { ok: false, error: 'No se pudo votar.' };
  revalidatePath('/liga');
  return { ok: true };
}
