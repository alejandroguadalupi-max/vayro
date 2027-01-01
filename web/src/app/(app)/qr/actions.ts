'use server';

import { revalidatePath } from 'next/cache';
import { requireProfile } from '@/lib/dal';
import { asPassStyle } from '@/lib/passstyle';
import { createClient } from '@/lib/supabase/server';

export async function savePassStyle(style: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const me = await requireProfile();
  const clean = asPassStyle(style);
  const supabase = await createClient();
  const { error } = await supabase.from('profiles').update({ pass_style: clean }).eq('id', me.id);
  if (error) {
    const missing = error.code === 'PGRST204' || error.code === '42703' || /pass_style/.test(error.message ?? '');
    return { ok: false, error: missing ? 'Todavía no se puede guardar: falta un paso en la base de datos.' : 'No se pudo guardar tu tarjeta.' };
  }
  revalidatePath('/qr');
  return { ok: true };
}
