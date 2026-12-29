'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/dal';
import { firstError, scheduleSchema } from '@/lib/validation';

export type ScheduleInput = { schedule_on: boolean; default_view: string; schedule: unknown[]; timezone: string };

export async function saveSchedule(input: ScheduleInput): Promise<{ ok: boolean; error?: string }> {
  const me = await requireProfile();
  const parsed = scheduleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const supabase = await createClient();
  // Al cambiar la programación se anula el cambio manual pendiente.
  const { error } = await supabase.from('profiles').update({ ...parsed.data, view_override: null }).eq('id', me.id);
  if (error) return { ok: false, error: 'No se pudo guardar la programación.' };
  revalidatePath('/', 'layout');
  return { ok: true };
}
