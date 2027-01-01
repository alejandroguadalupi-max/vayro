'use server';

import { revalidatePath } from 'next/cache';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { placeKey } from '@/lib/plans';

export type PlanResult = { ok: true } | { ok: false; error: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MISSING = 'Falta un paso en la base de datos para poder guardar planes.';

export async function savePlan(night: string, place: string): Promise<PlanResult> {
  await requireProfile();
  const name = place.trim().replace(/\s+/g, ' ').slice(0, 60);
  const key = placeKey(name);
  if (!DAY.test(night)) return { ok: false, error: 'Elige una noche.' };
  if (name.length < 2 || key.length < 2) return { ok: false, error: 'Escribe a qué fiesta o sitio vas.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('set_plan', { p_night: night, p_place: name, p_key: key });
  if (error) return { ok: false, error: error.code === 'PGRST202' || error.code === '42883' ? MISSING : 'No se pudo guardar tu plan.' };
  if (data === 'date') return { ok: false, error: 'Solo puedes apuntar planes de las próximas dos semanas.' };
  if (data !== 'ok') return { ok: false, error: 'No se pudo guardar tu plan.' };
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
