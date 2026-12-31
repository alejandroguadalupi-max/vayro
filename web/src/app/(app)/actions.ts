'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getMyProfile, requireProfile } from '@/lib/dal';
import { activeView, asView, contactSnapshot, meetMode, toPublic, type View } from '@/lib/profile';
import { resolveProfileById } from '@/lib/public-profile';
import { localDate } from '@/lib/contacts';
import { notify } from '@/lib/notify';
import { createAdminClient } from '@/lib/supabase/admin';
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
  if (r.kind === 'tap' && r.from_profile_id) await connectBack(me, r.from_profile_id, asView(r.view));
  revalidatePath('/panel');
  if (c) redirect(`/contactos/${c.id}?nuevo=1`);
  redirect('/contactos');
}

/**
 * Intercambio mutuo: al aceptar a alguien de Vayro, tu tarjeta (en el mismo modo que eligió) entra
 * también en su agenda y le llega un aviso. Solo se comparte lo que ese modo hace público.
 */
async function connectBack(me: Awaited<ReturnType<typeof requireProfile>>, otherId: string, view: View) {
  const admin = createAdminClient();
  const { data: other } = await admin.from('profiles').select('id, timezone, categories').eq('id', otherId).maybeSingle();
  if (!other) return;
  const pub = toPublic(me, view);
  const snap = contactSnapshot(pub);
  const cats = (other.categories as string[] | null) ?? [];
  const tz = (other.timezone as string) || 'Europe/Madrid';
  const { error } = await admin.from('contacts').insert({
    owner_id: other.id,
    linked_profile_id: me.id,
    name: pub.name || me.handle,
    ...snap,
    links: { ...snap.links, tap: me.handle },
    category: view === 'business' ? (cats.includes('Business') ? 'Business' : cats[0] ?? 'Business') : cats.includes('Fiesta') ? 'Fiesta' : cats.includes('Social') ? 'Social' : cats[0] ?? 'Social',
    met_on: localDate(tz),
    source: 'exchange',
    card: pub,
    mode: view,
  });
  // 23505: ya te tenía guardado. El aviso sale igual: ha aceptado su solicitud.
  if (error && error.code !== '23505') return;
  const name = (me.display_name || me.handle).split(' ')[0];
  await notify({ profileId: other.id, kind: 'accepted', title: `${name} ha aceptado tu tarjeta`, body: 'Ya estáis conectados: tenéis el perfil del otro en la agenda.', href: '/contactos' });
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
