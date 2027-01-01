'use server';

import { revalidatePath } from 'next/cache';
import { requireProfile } from '@/lib/dal';
import type { Venue } from '@/lib/geo';
import { createClient } from '@/lib/supabase/server';

export type PlanResult = { ok: true; venue?: Venue } | { ok: false; error: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MISSING = 'Falta un paso en la base de datos para poder guardar planes.';
const isMissing = (code?: string) => code === 'PGRST202' || code === 'PGRST205' || code === '42883' || code === '42P01';

/**
 * Apuntarse a una discoteca una noche. Las discotecas las cargamos nosotros (no se pueden añadir desde la web).
 * Quién ve tu nombre ya no va por plan: sales con tu nombre y tu foto; tus estados, según tu cuenta (pública o privada).
 */
export async function savePlan(night: string, venueId: string): Promise<PlanResult> {
  await requireProfile();
  if (!DAY.test(night)) return { ok: false, error: 'Elige una noche.' };
  const supabase = await createClient();
  const { data: v, error: e1 } = await supabase.from('venues').select('id,name,lat,lng').eq('id', venueId).maybeSingle();
  if (e1) return { ok: false, error: MISSING };
  if (!v) return { ok: false, error: 'No encontramos esa discoteca. Prueba a elegirla otra vez.' };
  const { data, error } = await supabase.rpc('set_plan', { p_night: night, p_venue: v.id, p_vis: 'all' });
  if (error) return { ok: false, error: isMissing(error.code) ? MISSING : 'No se pudo guardar tu plan.' };
  if (data === 'date') return { ok: false, error: 'Solo puedes apuntar planes de las próximas dos semanas.' };
  if (data !== 'ok') return { ok: false, error: 'No se pudo guardar tu plan.' };
  revalidatePath('/salir');
  revalidatePath('/panel');
  return { ok: true, venue: v as Venue };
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
