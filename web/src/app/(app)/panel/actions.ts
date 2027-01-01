'use server';

import { revalidatePath } from 'next/cache';
import { requireProfile } from '@/lib/dal';
import { kmBetween, norm, type Venue } from '@/lib/geo';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { osmVenues } from '@/lib/venues';

export type Vis = 'anon' | 'friends' | 'all';
export type PlanResult = { ok: true; venue?: Venue } | { ok: false; error: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const VIS: Vis[] = ['anon', 'friends', 'all'];
const MISSING = 'Falta un paso en la base de datos para poder guardar planes.';
const isMissing = (code?: string) => code === 'PGRST202' || code === 'PGRST205' || code === '42883' || code === '42P01';
const okCoords = (lat: number, lng: number) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/**
 * Se asegura de que la discoteca existe en la base de datos. Las de OpenStreetMap se
 * comprueban contra OpenStreetMap (nombre y posición salen de allí, no del navegador).
 */
async function ensureVenue(v: Venue): Promise<Venue | null> {
  const admin = createAdminClient();
  const { data: have } = await admin.from('venues').select('id,name,lat,lng').eq('id', v.id).maybeSingle();
  if (have) return have as Venue;
  if (!/^osm:[nwr]\d{1,15}$/.test(v.id) || !okCoords(v.lat, v.lng)) return null;
  const real = (await osmVenues(v.lat, v.lng)).find((x) => x.id === v.id);
  if (!real) return null;
  const { error } = await admin.from('venues').upsert(real, { onConflict: 'id', ignoreDuplicates: true });
  return error ? null : real;
}

export async function savePlan(night: string, venue: Venue, vis: Vis): Promise<PlanResult> {
  await requireProfile();
  if (!DAY.test(night)) return { ok: false, error: 'Elige una noche.' };
  if (!VIS.includes(vis)) return { ok: false, error: 'Elige quién puede ver tu nombre.' };
  let v: Venue | null;
  try {
    v = await ensureVenue(venue);
  } catch {
    return { ok: false, error: MISSING };
  }
  if (!v) return { ok: false, error: 'No encontramos esa discoteca. Prueba a elegirla otra vez.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('set_plan', { p_night: night, p_venue: v.id, p_vis: vis });
  if (error) return { ok: false, error: isMissing(error.code) ? MISSING : 'No se pudo guardar tu plan.' };
  if (data === 'date') return { ok: false, error: 'Solo puedes apuntar planes de las próximas dos semanas.' };
  if (data !== 'ok') return { ok: false, error: 'No se pudo guardar tu plan.' };
  revalidatePath('/panel');
  return { ok: true, venue: v };
}

export async function setPlanVisibility(night: string, vis: Vis): Promise<PlanResult> {
  await requireProfile();
  if (!DAY.test(night) || !VIS.includes(vis)) return { ok: false, error: 'No se pudo cambiar.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_plan_visibility', { p_night: night, p_vis: vis });
  if (error) return { ok: false, error: 'No se pudo cambiar.' };
  revalidatePath('/panel');
  return { ok: true };
}

export async function clearPlan(night: string): Promise<PlanResult> {
  await requireProfile();
  if (!DAY.test(night)) return { ok: false, error: 'Elige una noche.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('clear_plan', { p_night: night });
  if (error) return { ok: false, error: 'No se pudo quitar tu plan.' };
  revalidatePath('/panel');
  return { ok: true };
}

/**
 * Añadir una discoteca que no sale en la lista, marcándola en el mapa.
 * Si ya hay una con el mismo nombre a menos de 300 m, se usa esa (así no hay repetidas).
 */
export async function addVenue(name: string, lat: number, lng: number): Promise<PlanResult> {
  const me = await requireProfile();
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (clean.length < 2) return { ok: false, error: 'Escribe el nombre de la discoteca.' };
  if (!okCoords(lat, lng)) return { ok: false, error: 'Marca la discoteca en el mapa.' };
  const key = norm(clean);
  const same = (v: Venue) => {
    const k = norm(v.name);
    return kmBetween(v, { lat, lng }) < 0.3 && (k === key || k.includes(key) || key.includes(k));
  };
  const admin = createAdminClient();
  const d = 0.01;
  const { data: near, error: e1 } = await admin.from('venues').select('id,name,lat,lng').gte('lat', lat - d).lte('lat', lat + d).gte('lng', lng - d * 1.5).lte('lng', lng + d * 1.5);
  if (e1) return { ok: false, error: isMissing(e1.code) ? MISSING : 'No se pudo añadir.' };
  const dup = ((near ?? []) as Venue[]).find(same) ?? (await osmVenues(lat, lng)).find(same);
  if (dup) {
    await admin.from('venues').upsert(dup, { onConflict: 'id', ignoreDuplicates: true });
    return { ok: true, venue: dup };
  }
  // Límite para evitar spam: 5 discotecas nuevas por persona y día.
  const since = new Date(Date.now() - 864e5).toISOString();
  const { count } = await admin.from('venues').select('id', { count: 'exact', head: true }).eq('created_by', me.id).gte('created_at', since);
  if ((count ?? 0) >= 5) return { ok: false, error: 'Ya has añadido 5 discotecas hoy. Prueba mañana.' };
  const v: Venue = { id: `vy:${crypto.randomUUID()}`, name: clean, lat, lng };
  const { error } = await admin.from('venues').insert({ ...v, created_by: me.id });
  if (error) return { ok: false, error: 'No se pudo añadir.' };
  return { ok: true, venue: v };
}
