'use server';

import { revalidatePath } from 'next/cache';
import { requireProfile } from '@/lib/dal';
import type { Venue } from '@/lib/geo';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { verifyPlace } from '@/lib/places';
import { syncOuting } from '@/lib/outing';

export type Vis = 'anon' | 'friends' | 'all';
export type PlanResult = { ok: true; venue?: Venue } | { ok: false; error: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const VIS: Vis[] = ['anon', 'friends', 'all'];
const MISSING = 'Falta un paso en la base de datos para poder guardar planes.';
const isMissing = (code?: string) => code === 'PGRST202' || code === 'PGRST205' || code === '42883' || code === '42P01';

/**
 * El sitio tiene que existir en la base de datos. Si es uno nuevo del buscador, se comprueba
 * en OpenStreetMap (nombre y coordenadas salen de allí, no del navegador) y se da de alta.
 */
async function ensureVenue(v: Venue, me: string): Promise<Venue | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('venues').select('id,name,lat,lng').eq('id', v.id).maybeSingle();
  if (error) throw error;
  if (data) return data as Venue;
  if (!/^osm:[nwr][0-9]{1,15}$/.test(v.id) || typeof v.name !== 'string') return null;
  const admin = createAdminClient();
  const since = new Date(Date.now() - 864e5).toISOString();
  const { count } = await admin.from('venues').select('id', { count: 'exact', head: true }).eq('created_by', me).gte('created_at', since);
  if ((count ?? 0) >= 15) return null;
  const p = await verifyPlace(v.id, v.name.slice(0, 80));
  if (!p) return null;
  const { error: e2 } = await admin.from('venues').upsert(
    { id: p.id, name: p.name, lat: p.lat, lng: p.lng, kind: p.kind, zone: 'lpa', tags: { addr: p.addr, what: p.what }, created_by: me },
    { onConflict: 'id', ignoreDuplicates: true },
  );
  if (e2) return null;
  return { id: p.id, name: p.name, lat: p.lat, lng: p.lng };
}

export async function savePlan(night: string, venue: Venue, vis: Vis): Promise<PlanResult> {
  const me = await requireProfile();
  if (!DAY.test(night)) return { ok: false, error: 'Elige una noche.' };
  if (!VIS.includes(vis)) return { ok: false, error: 'Elige quién puede ver tu nombre.' };
  let v: Venue | null;
  try {
    v = await ensureVenue(venue, me.id);
  } catch {
    return { ok: false, error: MISSING };
  }
  if (!v) return { ok: false, error: 'No encontramos ese sitio. Prueba a buscarlo otra vez.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('set_plan', { p_night: night, p_venue: v.id, p_vis: vis });
  if (error) return { ok: false, error: isMissing(error.code) ? MISSING : 'No se pudo guardar tu plan.' };
  if (data === 'date') return { ok: false, error: 'Solo puedes apuntar planes de las próximas dos semanas.' };
  if (data !== 'ok') return { ok: false, error: 'No se pudo guardar tu plan.' };
  await syncOuting(supabase, me.id, night, v.id, { plan: false });
  revalidatePath('/grupo');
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
  const me = await requireProfile();
  if (!DAY.test(night)) return { ok: false, error: 'Elige una noche.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('clear_plan', { p_night: night });
  if (error) return { ok: false, error: 'No se pudo quitar tu plan.' };
  await syncOuting(supabase, me.id, night, null, { plan: false });
  revalidatePath('/grupo');
  revalidatePath('/salir');
  revalidatePath('/panel');
  return { ok: true };
}

/** La primera vez que sales con tu nombre: aceptas que te vean quienes van al mismo sitio (+18). */
export async function acceptConsent(): Promise<PlanResult> {
  await requireProfile();
  const supabase = await createClient();
  const { error } = await supabase.rpc('accept_salir_consent');
  if (error) return { ok: false, error: isMissing(error.code) ? MISSING : 'No se pudo guardar.' };
  return { ok: true };
}

const UUID = /^[0-9a-f-]{36}$/i;

/** Denunciar a alguien que sale en la lista de una discoteca. */
export async function reportPerson(id: string, reason: string, context: string): Promise<PlanResult> {
  const me = await requireProfile();
  if (!UUID.test(id) || id === me.id) return { ok: false, error: 'No se pudo enviar.' };
  // Misma tabla que las denuncias de perfiles: solo el servidor escribe y la lee.
  const admin = createAdminClient();
  const { count } = await admin.from('reports').select('id', { count: 'exact', head: true }).eq('reporter_id', me.id).gte('created_at', new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= 5) return { ok: false, error: 'Has enviado varias denuncias. Inténtalo más tarde.' };
  const details = `[${context.slice(0, 120)}] ${reason.trim()}`.slice(0, 500);
  const { error } = await admin.from('reports').insert({ target_profile_id: id, reason: 'inappropriate', details, reporter_id: me.id });
  if (error) return { ok: false, error: 'No se pudo enviar.' };
  return { ok: true };
}

/** Bloquear: ninguno de los dos vuelve a ver al otro en Salir, estados ni listas. */
export async function blockPerson(id: string, name: string): Promise<PlanResult> {
  const me = await requireProfile();
  if (!UUID.test(id) || id === me.id) return { ok: false, error: 'No se pudo bloquear.' };
  const supabase = await createClient();
  const { error } = await supabase.from('blocks').insert({ blocked_profile_id: id, label: name.slice(0, 60) });
  if (error) return { ok: false, error: 'No se pudo bloquear.' };
  revalidatePath('/salir');
  return { ok: true };
}
