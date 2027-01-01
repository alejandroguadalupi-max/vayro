'use server';

import { revalidatePath } from 'next/cache';
import { requireProfile } from '@/lib/dal';
import { SUPABASE_URL } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';

export type BasicsResult = { ok: true } | { ok: false; error: string };

/** "@ana.g", "instagram.com/ana.g/" o "ana.g" → "ana.g". */
function cleanIg(raw: string): string {
  return raw.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '').trim();
}

/** Lo básico para que te reconozcan: foto, nombre e Instagram. */
export async function saveBasics(input: { name: string; ig: string; photo: string | null }): Promise<BasicsResult> {
  const me = await requireProfile();
  const name = String(input.name ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 60) return { ok: false, error: 'Pon tu nombre (de 2 a 60 letras).' };
  const ig = cleanIg(String(input.ig ?? ''));
  if (ig && !/^[A-Za-z0-9._]{1,30}$/.test(ig)) return { ok: false, error: 'Ese usuario de Instagram no es válido.' };
  const photo = input.photo || null;
  const own = `${SUPABASE_URL}/storage/v1/object/public/avatars/${me.id}/`;
  if (photo && !photo.startsWith(own)) return { ok: false, error: 'La foto no es válida. Súbela de nuevo.' };
  const social = { ...((me as { social?: Record<string, string> }).social ?? {}) };
  if (ig) social.instagram = ig;
  else delete social.instagram;
  const supabase = await createClient();
  const { error } = await supabase.from('profiles').update({ display_name: name, photo_url: photo, social }).eq('id', me.id);
  if (error) return { ok: false, error: 'No se pudo guardar. Inténtalo de nuevo.' };
  revalidatePath('/tu');
  revalidatePath('/salir');
  return { ok: true };
}
