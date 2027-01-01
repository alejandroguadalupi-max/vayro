'use server';

import { revalidatePath } from 'next/cache';
import { requireProfile } from '@/lib/dal';
import { localDate } from '@/lib/contacts';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { removePhotos, signedUrls, uploadPhoto } from '@/lib/uploads';

export type StatusState = { ok?: boolean; error?: string };
export type Story = { id: string; url: string; venue: string | null; caption: string; at: string };

const MISSING = 'Falta un paso en la base de datos para activar los estados.';

/** Subir un estado de fiesta: una foto de la noche, con su discoteca si quieres. */
export async function postStatus(_p: StatusState, fd: FormData): Promise<StatusState> {
  const me = await requireProfile();
  const photo = fd.get('photo');
  if (!(photo instanceof File) || !photo.size) return { error: 'Elige una foto.' };
  const caption = String(fd.get('caption') ?? '').trim().replace(/\s+/g, ' ').slice(0, 120);
  const venue = String(fd.get('venue') ?? '').slice(0, 60);
  const supabase = await createClient();
  // Solo la noche que sales: antes de las 8 de la mañana cuenta como la noche de ayer.
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: me.timezone || 'Atlantic/Canary', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  const night = localDate(me.timezone || 'Atlantic/Canary', hour < 8 ? -1 : 0);
  const { data: plan } = await supabase.from('plans').select('venue_id').eq('profile_id', me.id).eq('night', night).maybeSingle();
  if (!plan) return { error: 'Los estados son para la noche que sales. Apúntate en Salir a dónde vas y podrás subirlos.' };
  let venueId: string | null = (plan.venue_id as string | null) ?? null;
  if (venue) {
    const { data } = await supabase.from('venues').select('id').eq('id', venue).maybeSingle();
    venueId = (data?.id as string | undefined) ?? null;
  }
  const admin = createAdminClient();
  // Límite para evitar abusos: 30 estados al día.
  const since = new Date(Date.now() - 864e5).toISOString();
  const { count, error: e0 } = await admin.from('statuses').select('id', { count: 'exact', head: true }).eq('profile_id', me.id).gte('created_at', since);
  if (e0) return { error: MISSING };
  if ((count ?? 0) >= 30) return { error: 'Ya has subido 30 estados hoy.' };
  const up = await uploadPhoto('statuses', me.id, photo);
  if (up.error || !up.path) return { error: up.error ?? 'No se pudo subir la foto.' };
  const { error } = await admin.from('statuses').insert({ profile_id: me.id, photo_path: up.path, venue_id: venueId, caption, night });
  if (error) {
    await removePhotos('statuses', [up.path]);
    return { error: 'No se pudo guardar tu estado.' };
  }
  revalidatePath('/salir');
  revalidatePath('/panel');
  revalidatePath('/estados');
  return { ok: true };
}

/** Borrar uno de mis estados (también de mi archivo). */
export async function deleteStatus(id: string): Promise<StatusState> {
  const me = await requireProfile();
  const admin = createAdminClient();
  const { data } = await admin.from('statuses').select('id,photo_path,profile_id').eq('id', id).maybeSingle();
  if (!data || data.profile_id !== me.id) return { error: 'No se pudo borrar.' };
  const { error } = await admin.from('statuses').delete().eq('id', id);
  if (error) return { error: 'No se pudo borrar.' };
  await removePhotos('statuses', [data.photo_path as string]);
  revalidatePath('/salir');
  revalidatePath('/panel');
  revalidatePath('/estados');
  return { ok: true };
}

/** Los estados de hoy de una persona, si su cuenta te deja verlos. */
export async function getStories(profileId: string): Promise<Story[]> {
  await requireProfile();
  if (!/^[0-9a-f-]{36}$/i.test(profileId)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('person_statuses', { p_profile: profileId });
  if (error || !data) return [];
  const rows = data as { id: string; photo_path: string; venue: string | null; caption: string; created_at: string }[];
  const urls = await signedUrls('statuses', rows.map((r) => r.photo_path));
  return rows.filter((r) => urls.has(r.photo_path)).map((r) => ({ id: r.id, url: urls.get(r.photo_path)!, venue: r.venue, caption: r.caption, at: r.created_at }));
}
