'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/dal';
import { localDate, parseLink } from '@/lib/contacts';
import { SITE_HOST } from '@/lib/env';
import { contactSchema, firstError, newContactSchema } from '@/lib/validation';
import { resolveProfile } from '@/lib/public-profile';
import { activeView, contactSnapshot, meetMode } from '@/lib/profile';

export type FormState = { error?: string; ok?: boolean };

export async function createContact(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireProfile();
  const parsed = newContactSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const d = parsed.data;
  if (!me.categories.includes(d.category)) return { error: 'Categoría no válida.' };
  const link = parseLink(d.link, SITE_HOST);
  if (!link) return { error: 'No reconocemos ese enlace. Prueba con la dirección completa.' };

  const myView = activeView(me);
  const links = { ...link.links, ...(d.phone ? { phone: d.phone } : {}), ...(d.email ? { email: d.email } : {}) };
  let extra: Record<string, unknown> = { mode: myView };
  if (link.tapHandle) {
    const r = await resolveProfile(link.tapHandle);
    if (r.kind === 'found' && r.row.id !== me.id && !r.row.paused) {
      const snap = contactSnapshot(r.pub);
      extra = { linked_profile_id: r.row.id, ...snap, links: { ...links, ...snap.links, tap: r.row.handle }, card: r.pub, mode: meetMode(myView, r.view) };
    }
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('contacts')
    .insert({
      owner_id: me.id,
      name: d.name,
      category: d.category,
      place: d.place,
      event: d.event,
      note: d.note,
      links,
      met_on: localDate(me.timezone),
      source: link.tapHandle ? 'link' : 'manual',
      ...extra,
    })
    .select('id')
    .single();
  if (error) return { error: error.code === '23505' ? 'Ya tienes a esta persona en tu agenda.' : 'No se pudo guardar.' };
  revalidatePath('/contactos');
  redirect(`/contactos/${data.id}`);
}

export type ContactEdit = {
  name: string; category: string; status: string; met_on: string; place: string; event: string;
  tags: string[]; note: string; reminder_on: string; reminder_text: string; reminder_done: boolean;
};

export async function updateContact(id: string, input: ContactEdit): Promise<FormState> {
  const me = await requireProfile();
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return { error: firstError(parsed.error) };
  if (!me.categories.includes(parsed.data.category)) return { error: 'Categoría no válida.' };
  const supabase = await createClient();
  const { error } = await supabase.from('contacts').update(parsed.data).eq('id', id);
  if (error) return { error: 'No se pudo guardar.' };
  revalidatePath('/contactos');
  revalidatePath('/panel');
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

export async function addCategory(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireProfile();
  const name = String(fd.get('name') ?? '').trim().slice(0, 30);
  if (!name) return { error: 'Escribe un nombre.' };
  if (me.categories.some((c) => c.toLowerCase() === name.toLowerCase())) return { error: 'Ya existe esa categoría.' };
  if (me.categories.length >= 30) return { error: 'Máximo 30 categorías.' };
  const supabase = await createClient();
  const { error } = await supabase.from('profiles').update({ categories: [...me.categories, name] }).eq('id', me.id);
  if (error) return { error: 'No se pudo crear.' };
  revalidatePath('/contactos');
  return { ok: true };
}
