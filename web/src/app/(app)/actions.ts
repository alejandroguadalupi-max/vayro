'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getMyProfile, requireProfile } from '@/lib/dal';
import { activeView, asView, contactSnapshot, meetMode, toPublic, type View } from '@/lib/profile';
import { resolveProfileById } from '@/lib/public-profile';
import { localDate } from '@/lib/contacts';
import { viewSchema } from '@/lib/validation';

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}

export async function setView(fd: FormData) {
  const profile = await requireProfile();
  const view = viewSchema.safeParse(fd.get('view'));
  if (!view.success) return;
  // Ya no hay programación por horas: el modo elegido a mano es el que queda (y apaga un horario antiguo).
  const supabase = await createClient();
  await supabase.from('profiles').update({ default_view: view.data, view_override: null, schedule_on: false }).eq('id', profile.id);
  revalidatePath('/', 'layout');
}

/** Aceptar una solicitud: crea el contacto con lo que la otra persona eligió compartir. */
export async function acceptRequest(fd: FormData) {
  const me = await requireProfile();
  const id = String(fd.get('id') ?? '');
  const supabase = await createClient();
  const { data: r } = await supabase.from('exchange_requests').select('*').eq('id', id).maybeSingle();
  if (!r) return;

  let fields: Record<string, unknown> = {
    name: r.name,
    links: { ...(r.instagram ? { instagram: r.instagram } : {}), ...(r.phone ? { phone: r.phone } : {}) },
  };
  let theirView: View = asView(r.view);
  if (r.kind === 'tap' && r.from_profile_id) {
    const other = await resolveProfileById(r.from_profile_id);
    if (other) {
      const pub = toPublic(other.row, asView(r.view));
      const snap = contactSnapshot(pub);
      theirView = pub.view;
      fields = { name: other.row.display_name || r.name, linked_profile_id: other.row.id, ...snap, links: { ...snap.links, tap: other.row.handle }, card: pub };
    }
  }

  const { data: c, error } = await supabase
    .from('contacts')
    .insert({
      ...fields,
      owner_id: me.id,
      category: r.view === 'business' ? 'Business' : me.categories.includes('Fiesta') ? 'Fiesta' : 'Social',
      note: r.message ?? '',
      met_on: localDate(me.timezone),
      source: 'exchange',
      mode: meetMode(activeView(me), theirView),
    })
    .select('id')
    .single();
  if (error && error.code !== '23505') throw new Error('No se pudo guardar el contacto.');
  await supabase.from('exchange_requests').delete().eq('id', id);
  revalidatePath('/panel');
  if (c) redirect(`/contactos/${c.id}?nuevo=1`);
  redirect('/contactos');
}

export async function ignoreRequest(fd: FormData) {
  await requireProfile();
  const supabase = await createClient();
  await supabase.from('exchange_requests').delete().eq('id', String(fd.get('id') ?? ''));
  revalidatePath('/panel');
}

export async function blockRequest(fd: FormData) {
  const me = await requireProfile();
  const supabase = await createClient();
  const { data: r } = await supabase.from('exchange_requests').select('*').eq('id', String(fd.get('id') ?? '')).maybeSingle();
  if (!r) return;
  await supabase.from('blocks').insert({
    owner_id: me.id,
    blocked_profile_id: r.from_profile_id,
    blocked_ip_hash: r.from_profile_id ? null : r.ip_hash,
    label: r.name,
  });
  await supabase.from('exchange_requests').delete().eq('id', r.id);
  revalidatePath('/panel');
}

export async function reminderDone(fd: FormData) {
  if (!(await getMyProfile())) return;
  const supabase = await createClient();
  await supabase.from('contacts').update({ reminder_done: true }).eq('id', String(fd.get('id') ?? ''));
  revalidatePath('/panel');
  revalidatePath('/contactos');
}

/** Pausar o reactivar: con la pausa, la funda, el QR y el enlace solo muestran un aviso. */
export async function setPaused(fd: FormData) {
  const me = await requireProfile();
  const supabase = await createClient();
  await supabase.from('profiles').update({ paused: fd.get('paused') === '1' }).eq('id', me.id);
  revalidatePath('/', 'layout');
}
