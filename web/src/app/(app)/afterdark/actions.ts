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
export type ActResult = { state: AdState | null; error?: string };

const ACT_ERR: Record<string, string> = {
  game_gone: 'Esta partida ya no existe.',
  not_in_game: 'Esta partida no es tuya.',
  game_closed: 'Esta partida ya se cerró. Pide otra cuando queráis.',
  not_signed_in: 'Tu sesión ha caducado. Vuelve a entrar.',
  no_cards: 'No se pudieron repartir las cartas. Inténtalo otra vez.',
};

/** Una acción de la partida. Devuelve el estado nuevo (para pintarlo al momento) y, si falló, por qué. */
export async function gameAct(id: string, act: Act): Promise<ActResult> {
  await requireProfile();
  const supabase = await createClient();
  const { error } =
    act === 'accept' || act === 'decline'
      ? await supabase.rpc('ad_respond', { p_game: id, p_accept: act === 'accept' })
      : act === 'ready'
        ? await supabase.rpc('ad_ready', { p_game: id })
        : await supabase.rpc('ad_act', { p_game: id, p_action: act });
  const { data } = await supabase.rpc('ad_state', { p_game: id });
  const state = (data as AdState | null) ?? null;
  if (error) {
    console.error('[afterdark] %s %s: %s', act, id, error.message);
    const known = Object.entries(ACT_ERR).find(([k]) => error.message.includes(k))?.[1];
    return { state, error: known ?? `No se pudo (${error.code || 'error'}): ${error.message}`.slice(0, 200) };
  }
  // Aceptó pero la partida sigue esperando: algo no cuadra y hay que decirlo.
  if (act === 'accept' && state?.status === 'invited') return { state, error: 'No se pudo aceptar la partida. Inténtalo otra vez.' };
  return { state };
}
