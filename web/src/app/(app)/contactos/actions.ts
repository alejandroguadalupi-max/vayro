'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/dal';

export type FormState = { error?: string; ok?: boolean };

/** Tus notas sobre alguien (solo las ves tú). */
export async function saveNote(id: string, note: string): Promise<FormState> {
  await requireProfile();
  const supabase = await createClient();
  const { error } = await supabase.from('contacts').update({ note: note.slice(0, 4000) }).eq('id', id);
  if (error) return { error: 'No se pudo guardar.' };
  revalidatePath(`/contactos/${id}`);
  return { ok: true };
}

export async function deleteContact(fd: FormData) {
  await requireProfile();
  const supabase = await createClient();
  await supabase.from('contacts').delete().eq('id', String(fd.get('id') ?? ''));
  revalidatePath('/contactos');
  revalidatePath('/panel');
  redirect('/contactos');
}
