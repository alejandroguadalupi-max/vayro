'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getMyProfile, requireProfile } from '@/lib/dal';
import { activeView, asView, contactSnapshot, meetMode, toPublic, type View } from '@/lib/profile';
import { resolveProfileById } from '@/lib/public-profile';
import { localDate } from '@/lib/contacts';
import { connectBack, defaultCategory } from '@/lib/connect';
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

/** Guarda una solicitud en mi agenda (con lo que la otra persona eligió compartir) y, si tiene Vayro, cierra el intercambio. */
async function saveRequest(id: string): Promise<{ contactId?: string; name?: string }> {
  const me = await requireProfile();
  const supabase = await createClient();
  const { data: r } = await supabase.from('exchange_requests').select('*').eq('id', id).maybeSingle();
  if (!r) return {};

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
      category: defaultCategory(me.categories, asView(r.view)),
      note: r.message ?? '',
      met_on: localDate(me.timezone),
      source: 'exchange',
      mode: meetMode(activeView(me), theirView),
    })
    .select('id')
    .single();
  if (error && error.code !== '23505') throw new Error('No se pudo guardar el contacto.');
  await supabase.from('exchange_requests').delete().eq('id', id);
  if (r.kind === 'tap' && r.from_profile_id) await connectBack(me, r.from_profile_id, asView(r.view));
  revalidatePath('/contactos');
  revalidatePath('/panel');
  let contactId = c?.id as string | undefined;
  if (!contactId && r.from_profile_id) {
    const { data: old } = await supabase.from('contacts').select('id').eq('linked_profile_id', r.from_profile_id).maybeSingle();
    contactId = old?.id as string | undefined;
  }
  return { contactId, name: String(fields.name ?? r.name) };
}

/** Aceptar una solicitud desde la lista: guarda y abre la ficha. */
export async function acceptRequest(fd: FormData) {
  const { contactId } = await saveRequest(String(fd.get('id') ?? ''));
  if (contactId) redirect(`/contactos/${contactId}?nuevo=1`);
  redirect('/contactos');
}

/** Aceptar desde una notificación emergente, sin salir de donde estás. */
export async function acceptRequestQuick(id: string): Promise<{ ok: boolean; contactId?: string; name?: string }> {
  try {
    const r = await saveRequest(id);
    return { ok: !!r.contactId, ...r };
  } catch {
    return { ok: false };
  }
}

export async function ignoreRequest(fd: FormData) {
  await requireProfile();
  const supabase = await createClient();
  await supabase.from('exchange_requests').delete().eq('id', String(fd.get('id') ?? ''));
  revalidatePath('/panel');
  revalidatePath('/contactos');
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
  revalidatePath('/contactos');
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

export type InterestResult = { marked: boolean; mutual: boolean; error?: string };

/** «Me gustaría volver a verte»: privado. Solo si es mutuo se entera la otra persona. */
export async function toggleInterest(prev: InterestResult, fd: FormData): Promise<InterestResult> {
  await requireProfile();
  const supabase = await createClient();
  // La RLS garantiza que el contacto es mío.
  const { data: c } = await supabase.from('contacts').select('linked_profile_id').eq('id', String(fd.get('contact') ?? '')).maybeSingle();
  const other = c?.linked_profile_id as string | null | undefined;
  if (!other) return { ...prev, error: 'Solo funciona con personas que tienen Vayro.' };
  if (prev.marked) {
    const { error } = await supabase.from('interests').delete().eq('to_id', other);
    if (error) return { ...prev, error: 'No se pudo retirar. Inténtalo de nuevo.' };
    revalidatePath('/contactos');
    return { marked: false, mutual: false };
  }
  const { data, error } = await supabase.rpc('mark_interest', { p_to: other });
  if (error) return { ...prev, error: error.message.includes('rate_limited') ? 'Has marcado a mucha gente hoy. Vuelve mañana.' : 'No se pudo guardar. Inténtalo de nuevo.' };
  revalidatePath('/contactos');
  revalidatePath('/', 'layout');
  return { marked: true, mutual: !!data };
}

export type LikeState = { liked: boolean; mutual: boolean; error?: string };

/** ❤️ a una persona que tienes guardada. Si ella también te lo ha dado, os gustáis (solo es el aviso de match; el chat no cambia). */
export async function setLike(other: string, on: boolean): Promise<LikeState> {
  await requireProfile();
  if (!/^[0-9a-f-]{36}$/i.test(other)) return { liked: !on, mutual: false, error: 'No se pudo guardar.' };
  const supabase = await createClient();
  if (!on) {
    const r = await supabase.rpc('unmark_interest', { p_to: other });
    if (r.error) await supabase.from('interests').delete().eq('to_id', other);
    revalidatePath('/contactos');
    return { liked: false, mutual: false };
  }
  const { data, error } = await supabase.rpc('mark_interest', { p_to: other });
  if (error) {
    return {
      liked: false,
      mutual: false,
      error: error.message.includes('rate_limited') ? 'Has dado muchos me gusta hoy. Vuelve mañana.' : error.message.includes('not_connected') ? 'Solo puedes darle me gusta a quien ves en Salir o tienes guardado.' : 'No se pudo guardar. Inténtalo de nuevo.',
    };
  }
  revalidatePath('/contactos');
  revalidatePath('/chats');
  return { liked: true, mutual: !!data };
}
