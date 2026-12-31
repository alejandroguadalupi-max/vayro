'use server';

import { redirect } from 'next/navigation';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import type { AdState } from '@/lib/afterdark';

const ERR: Record<string, string> = {
  not_connected: 'Solo puedes jugar con alguien con quien hayas intercambiado tarjetas (los dos en la agenda del otro).',
  rate_limited: 'Has enviado muchas invitaciones. Espera un poco.',
};
const msg = (m: string) => Object.entries(ERR).find(([k]) => m.includes(k))?.[1] ?? 'No se pudo. Inténtalo de nuevo.';

/** Invitar a una conexión a AFTER DARK. Si ya hay una partida abierta entre los dos, lleva a esa. */
export async function inviteToPlay(fd: FormData) {
  await requireProfile();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('ad_invite', { p_to: String(fd.get('other') ?? '') });
  if (error || !data) redirect(`/afterdark?error=${encodeURIComponent(msg(error?.message ?? ''))}`);
  redirect(`/afterdark/${data}`);
}

export async function gameState(id: string): Promise<AdState | null> {
  await requireProfile();
  const supabase = await createClient();
  const { data } = await supabase.rpc('ad_state', { p_game: id });
  return (data as AdState | null) ?? null;
}

type Act = 'accept' | 'decline' | 'ready' | 'change' | 'skip' | 'complete' | 'leave';

/** Una acción de la partida. Devuelve el estado nuevo para pintarlo sin esperar al siguiente refresco. */
export async function gameAct(id: string, act: Act): Promise<AdState | null> {
  await requireProfile();
  const supabase = await createClient();
  if (act === 'accept' || act === 'decline') await supabase.rpc('ad_respond', { p_game: id, p_accept: act === 'accept' });
  else if (act === 'ready') await supabase.rpc('ad_ready', { p_game: id });
  else await supabase.rpc('ad_act', { p_game: id, p_action: act });
  const { data } = await supabase.rpc('ad_state', { p_game: id });
  return (data as AdState | null) ?? null;
}
