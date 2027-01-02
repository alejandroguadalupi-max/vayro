'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireProfile } from '@/lib/dal';
import { SUPABASE_URL } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { removePhotos, signedUrls, uploadPhoto } from '@/lib/uploads';
import { syncOuting } from '@/lib/outing';

export type LeagueState = { error?: string };

const JOIN_ERR: Record<string, string> = {
  invalid: 'Ese código no existe. Revisa que esté bien escrito.',
  full: 'Ese grupo ya está lleno (30 personas).',
  limit: 'Ya estás en 10 grupos: sal de alguno para entrar en otro.',
};

const isId = (s: string) => /^[0-9a-f-]{36}$/i.test(s);
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

export async function createLeague(_p: LeagueState, fd: FormData): Promise<LeagueState> {
  await requireProfile();
  const name = String(fd.get('name') ?? '').trim().slice(0, 40);
  if (!name) return { error: 'Ponle un nombre al grupo.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_league', { p_name: name });
  if (error || !data) return { error: 'No se pudo crear el grupo.' };
  if (data === 'limit') return { error: JOIN_ERR.limit };
  revalidatePath('/grupo');
  redirect(`/grupo?g=${data}`);
}

export async function joinLeague(_p: LeagueState, fd: FormData): Promise<LeagueState> {
  await requireProfile();
  const code = String(fd.get('code') ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (code.length !== 6) return { error: 'El código tiene 6 letras y números.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('join_league', { p_code: code });
  if (error) return { error: 'No se pudo entrar en el grupo.' };
  if (data !== 'ok' && data !== 'already') return { error: JOIN_ERR[data as string] ?? 'No se pudo entrar en el grupo.' };
  revalidatePath('/grupo');
  redirect(`/grupo?g=${code}`);
}

export async function leaveLeague(fd: FormData) {
  await requireProfile();
  const supabase = await createClient();
  await supabase.rpc('leave_league', { p_league: String(fd.get('id') ?? '') });
  revalidatePath('/grupo');
  redirect('/grupo');
}

/** «Salgo y voy a X» esa noche (o «no salgo» con venue = null). */
export async function groupVote(league: string, night: string, venue: string | null): Promise<{ ok: boolean; error?: string }> {
  const me = await requireProfile();
  if (!isId(league) || !isDay(night)) return { ok: false, error: 'No se pudo guardar.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('group_vote', { p_league: league, p_night: night, p_venue: venue });
  if (error) return { ok: false, error: 'Falta un paso en la base de datos para activar el grupo.' };
  if (data !== 'ok') return { ok: false, error: data === 'date' ? 'Esa noche ya pasó.' : 'No se pudo guardar.' };
  // Lo mismo en Salir y en tus otros grupos.
  await syncOuting(supabase, me.id, night, venue, { plan: true });
  // «No salgo»: que el grupo lo vea (no es lo mismo que no haber dicho nada).
  if (!venue) await supabase.rpc('group_decline', { p_night: night }).then(() => undefined, () => undefined);
  revalidatePath('/grupo');
  revalidatePath('/salir');
  return { ok: true };
}

export type Post = { id: string; profile_id: string; name: string; avatar: string | null; body: string; photo: string | null; video: boolean; moment: boolean; at: string; mine: boolean };
type Row = { id: string; profile_id: string; name: string; avatar: string | null; body: string; photo_path: string | null; moment: boolean; created_at: string; mine: boolean; video?: boolean };

/** Los mensajes y fotos de esa noche (solo si has dicho que sales), con las fotos firmadas 1 h. */
export async function groupFeed(league: string, night: string, after: string | null): Promise<Post[] | null> {
  await requireProfile();
  if (!isId(league) || !isDay(night)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('group_feed', { p_league: league, p_night: night, p_after: after });
  if (error) return null;
  const rows = (data ?? []) as Row[];
  const urls = await signedUrls('grupo', rows.map((r) => r.photo_path).filter((p): p is string => !!p));
  return rows.map((r) => ({
    id: r.id, profile_id: r.profile_id, name: r.name, avatar: r.avatar, body: r.body,
    photo: r.photo_path ? urls.get(r.photo_path) ?? null : null, video: !!r.video, moment: r.moment, at: r.created_at, mine: r.mine,
  }));
}

const POST_ERR: Record<string, string> = {
  out: 'Solo los que salen esa noche pueden escribir aquí.',
  date: 'Esta noche ya se cerró.',
  late: 'Se acabó el tiempo de la foto de grupo. La subimos como foto normal si quieres.',
  rate: 'Demasiados mensajes esta noche.',
  invalid: 'No se pudo enviar.',
};

const VIDEO_EXT: Record<string, string> = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };

/**
 * Para mandar un vídeo: el servidor comprueba que sales esa noche y da una URL firmada de un solo uso
 * con la que el navegador lo sube directamente (los vídeos no pasan por el servidor).
 */
export async function groupVideoSlot(league: string, night: string, type: string): Promise<{ path?: string; token?: string; error?: string }> {
  await requireProfile();
  const ext = VIDEO_EXT[type];
  if (!isId(league) || !isDay(night)) return { error: 'No se pudo enviar.' };
  if (!ext) return { error: 'Ese formato de vídeo no vale. Prueba con uno grabado con el móvil (MP4 o MOV).' };
  const supabase = await createClient();
  const st = await supabase.rpc('group_state', { p_league: league, p_night: night });
  if (!((st.data ?? [])[0] as { joined: boolean } | undefined)?.joined) return { error: POST_ERR.out };
  const path = `${league}/${night}/${crypto.randomUUID()}.${ext}`;
  const { data, error } = await createAdminClient().storage.from('grupo').createSignedUploadUrl(path);
  if (error || !data) return { error: 'No se pudo preparar la subida del vídeo.' };
  return { path: data.path, token: data.token };
}

/** Escribir o mandar una foto al chat de la noche. `moment` = es la foto de grupo sorpresa. */
export async function groupSend(fd: FormData): Promise<{ ok: boolean; error?: string }> {
  await requireProfile();
  const league = String(fd.get('league') ?? '');
  const night = String(fd.get('night') ?? '');
  const body = String(fd.get('body') ?? '').trim().slice(0, 1000);
  const moment = fd.get('moment') === '1';
  if (!isId(league) || !isDay(night)) return { ok: false, error: 'No se pudo enviar.' };
  const supabase = await createClient();
  // Antes de subir nada: ¿sales esa noche?
  const st = await supabase.rpc('group_state', { p_league: league, p_night: night });
  const state = (st.data ?? [])[0] as { joined: boolean } | undefined;
  if (st.error) return { ok: false, error: 'Falta un paso en la base de datos para activar el grupo.' };
  if (!state?.joined) return { ok: false, error: POST_ERR.out };
  const photo = fd.get('photo');
  const video = String(fd.get('video') ?? '');
  let path: string | null = null;
  if (video) {
    // El vídeo ya está subido: que sea de esta noche y que exista de verdad.
    const m = new RegExp(`^${league}/${night}/([0-9a-f-]{36}\\.(?:mp4|mov|webm))$`).exec(video);
    if (!m) return { ok: false, error: 'No se pudo enviar el vídeo.' };
    const { data: found } = await createAdminClient().storage.from('grupo').list(`${league}/${night}`, { search: m[1], limit: 1 });
    if (!found?.some((f) => f.name === m[1])) return { ok: false, error: 'El vídeo no llegó a subirse. Prueba otra vez.' };
    path = video;
  } else if (photo instanceof File && photo.size > 0) {
    const up = await uploadPhoto('grupo', `${league}/${night}`, photo);
    if (up.error) return { ok: false, error: up.error };
    path = up.path ?? null;
  }
  if (!body && !path) return { ok: false, error: 'Escribe algo o elige una foto.' };
  const { data, error } = await supabase.rpc('group_post', {
    p_league: league, p_night: night, p_body: body, p_photo: path, p_moment: moment && !video, ...(video ? { p_video: true } : {}),
  });
  if (error || data !== 'ok') {
    if (path) await removePhotos('grupo', [path]);
    return { ok: false, error: error ? (video ? 'Falta un paso en la base de datos para mandar vídeos.' : 'No se pudo enviar.') : POST_ERR[data as string] ?? 'No se pudo enviar.' };
  }
  return { ok: true };
}

/** Borrar un mensaje o foto tuyo. */
export async function groupDelete(id: string): Promise<{ ok: boolean }> {
  await requireProfile();
  if (!isId(id)) return { ok: false };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('group_post_delete', { p_id: id });
  if (error || data === null) return { ok: false };
  if (data) await removePhotos('grupo', [data as string]);
  return { ok: true };
}

/** Votar al MVP de la noche (cuando ya ha acabado). candidate = null quita tu voto. */
export async function groupMvp(league: string, night: string, candidate: string | null): Promise<{ ok: boolean; error?: string }> {
  await requireProfile();
  if (!isId(league) || !isDay(night) || (candidate !== null && !isId(candidate))) return { ok: false, error: 'No se pudo votar.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('group_mvp_vote', { p_league: league, p_night: night, p_candidate: candidate });
  if (error) return { ok: false, error: 'Falta un paso en la base de datos para votar al MVP.' };
  const MSG: Record<string, string> = { early: 'Se vota cuando acaba la noche.', date: 'La votación ya se cerró.', self: 'No puedes votarte a ti.', out: 'Solo votan los que salieron.' };
  if (data !== 'ok') return { ok: false, error: MSG[data as string] ?? 'No se pudo votar.' };
  return { ok: true };
}

/**
 * Cambiar el nombre y la foto del grupo. `photo`: undefined = dejar la que hay, null = quitarla,
 * o una foto nueva que acabas de subir a tu carpeta.
 */
export async function updateGroup(league: string, name: string, photo: string | null | undefined): Promise<{ ok: boolean; error?: string }> {
  const me = await requireProfile();
  if (!isId(league)) return { ok: false, error: 'No se pudo guardar.' };
  const n = name.trim().slice(0, 40);
  if (!n) return { ok: false, error: 'Ponle un nombre al grupo.' };
  const supabase = await createClient();
  let p: string | null;
  if (photo === undefined) {
    const { data } = await supabase.from('leagues').select('photo_url').eq('id', league).maybeSingle();
    p = (data as { photo_url?: string | null } | null)?.photo_url ?? null;
  } else {
    const own = `${SUPABASE_URL}/storage/v1/object/public/avatars/${me.id}/`;
    if (photo !== null && (!photo.startsWith(own) || photo.length > 400)) return { ok: false, error: 'Esa foto no vale. Prueba a subirla otra vez.' };
    p = photo;
  }
  const { data, error } = await supabase.rpc('update_league', { p_league: league, p_name: n, p_photo: p });
  if (error) return { ok: false, error: 'Falta un paso en la base de datos para editar el grupo.' };
  if (data !== 'ok') return { ok: false, error: 'No se pudo guardar.' };
  revalidatePath('/grupo');
  return { ok: true };
}
