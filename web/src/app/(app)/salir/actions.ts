'use server';

import { revalidatePath } from 'next/cache';
import { requireProfile } from '@/lib/dal';
import { kmBetween, norm, type Venue } from '@/lib/geo';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { inGC, zoneOf } from '@/lib/gc';

export type Vis = 'anon' | 'friends' | 'all';
export type PlanResult = { ok: true; venue?: Venue } | { ok: false; error: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const VIS: Vis[] = ['anon', 'friends', 'all'];
const MISSING = 'Falta un paso en la base de datos para poder guardar planes.';
const isMissing = (code?: string) => code === 'PGRST202' || code === 'PGRST205' || code === '42883' || code === '42P01';
const okCoords = (lat: number, lng: number) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** La discoteca tiene que existir ya en la base de datos (las de la isla vienen cargadas). */
async function ensureVenue(v: Venue): Promise<Venue | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('venues').select('id,name,lat,lng').eq('id', v.id).maybeSingle();
  if (error) throw error;
  return (data as Venue | null) ?? null;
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
  revalidatePath('/salir');
  revalidatePath('/panel');
  return { ok: true, venue: v };
}

export async function setPlanVisibility(night: string, vis: Vis): Promise<PlanResult> {
  await requireProfile();
  if (!DAY.test(night) || !VIS.includes(vis)) return { ok: false, error: 'No se pudo cambiar.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_plan_visibility', { p_night: night, p_vis: vis });
  if (error) return { ok: false, error: 'No se pudo cambiar.' };
  revalidatePath('/salir');
  revalidatePath('/panel');
  return { ok: true };
}

export async function clearPlan(night: string): Promise<PlanResult> {
  await requireProfile();
  if (!DAY.test(night)) return { ok: false, error: 'Elige una noche.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('clear_plan', { p_night: night });
  if (error) return { ok: false, error: 'No se pudo quitar tu plan.' };
  revalidatePath('/salir');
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
  if (!inGC(lat, lng)) return { ok: false, error: 'De momento Vayro solo está en Gran Canaria.' };
  const key = norm(clean);
  const same = (v: Venue) => {
    const k = norm(v.name);
    return kmBetween(v, { lat, lng }) < 0.3 && (k === key || k.includes(key) || key.includes(k));
  };
  const admin = createAdminClient();
  const d = 0.01;
  const { data: near, error: e1 } = await admin.from('venues').select('id,name,lat,lng').gte('lat', lat - d).lte('lat', lat + d).gte('lng', lng - d * 1.5).lte('lng', lng + d * 1.5);
  if (e1) return { ok: false, error: isMissing(e1.code) ? MISSING : 'No se pudo añadir.' };
  const dup = ((near ?? []) as Venue[]).find(same);
  if (dup) return { ok: true, venue: dup };
  // Límite para evitar spam: 5 discotecas nuevas por persona y día.
  const since = new Date(Date.now() - 864e5).toISOString();
  const { count } = await admin.from('venues').select('id', { count: 'exact', head: true }).eq('created_by', me.id).gte('created_at', since);
  if ((count ?? 0) >= 5) return { ok: false, error: 'Ya has añadido 5 discotecas hoy. Prueba mañana.' };
  const v: Venue = { id: `vy:${crypto.randomUUID()}`, name: clean, lat, lng };
  const { error } = await admin.from('venues').insert({ ...v, created_by: me.id, kind: 'disco', zone: zoneOf(lat, lng) });
  if (error) return { ok: false, error: 'No se pudo añadir.' };
  return { ok: true, venue: v };
}
