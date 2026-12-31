'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/dal';

export type FormState = { error?: string; ok?: boolean };

const refresh = (id?: string) => {
  revalidatePath('/contactos');
  revalidatePath('/panel');
  if (id) revalidatePath(`/contactos/${id}`);
};

/** Tus notas sobre alguien (solo las ves tú). */
export async function saveNote(id: string, note: string): Promise<FormState> {
  await requireProfile();
  const supabase = await createClient();
  const { error } = await supabase.from('contacts').update({ note: note.slice(0, 4000) }).eq('id', id);
  if (error) return { error: 'No se pudo guardar.' };
  revalidatePath(`/contactos/${id}`);
  return { ok: true };
}

/** El nombre con el que la guardas: el que quieras («Laura la del baile»). Solo lo ves tú. */
export async function renameContact(id: string, name: string): Promise<FormState> {
  await requireProfile();
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!clean) return { error: 'Ponle algún nombre.' };
  const supabase = await createClient();
  const { data, error } = await supabase.from('contacts').update({ name: clean }).eq('id', id).select('id').maybeSingle();
  if (error || !data) return { error: 'No se pudo guardar el nombre.' };
  refresh(id);
  return { ok: true };
}

export async function deleteContact(fd: FormData) {
  await requireProfile();
  const supabase = await createClient();
  await supabase.from('contacts').delete().eq('id', String(fd.get('id') ?? ''));
  refresh();
  redirect('/contactos');
}

/**
 * Bloquear: desaparece de tu lista, se cierra el chat y no puede volver a enviarte su tarjeta.
 * No se le avisa. Se puede desbloquear desde Ajustes.
 */
export async function blockContact(fd: FormData) {
  const me = await requireProfile();
  const supabase = await createClient();
  const { data: c } = await supabase.from('contacts').select('id, name, linked_profile_id').eq('id', String(fd.get('id') ?? '')).maybeSingle();
  if (!c) redirect('/contactos');
  if (c.linked_profile_id) {
    const { data: old } = await supabase.from('blocks').select('id').eq('blocked_profile_id', c.linked_profile_id).maybeSingle();
    if (!old) await supabase.from('blocks').insert({ owner_id: me.id, blocked_profile_id: c.linked_profile_id, label: String(c.name).slice(0, 60) });
    await supabase.from('exchange_requests').delete().eq('from_profile_id', c.linked_profile_id);
  }
  await supabase.from('contacts').delete().eq('id', c.id);
  refresh();
  revalidatePath('/chats');
  redirect('/contactos?bloqueado=1');
}
