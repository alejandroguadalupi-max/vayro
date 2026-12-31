'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { getMyProfile } from '@/lib/dal';
import { clientIp } from '@/lib/request';
import { ipHash, verifyTapToken } from '@/lib/tokens';
import { verifyTurnstile } from '@/lib/turnstile';
import { localDate } from '@/lib/contacts';
import { activeView, contactSnapshot, meetMode } from '@/lib/profile';
import { notify } from '@/lib/notify';
import { resolveProfile } from '@/lib/public-profile';
import { firstError, liteRequestSchema, saveFromProfileSchema, viewSchema } from '@/lib/validation';

export type ActionState = { ok?: boolean; error?: string; message?: string };

type Target = { id: string; request_policy: string; display_name: string; paused: boolean };

async function loadTarget(handle: string): Promise<Target | null> {
  const { data } = await createAdminClient().from('profiles').select('id, request_policy, display_name, paused').eq('handle', handle).maybeSingle();
  return (data as Target | null) ?? null;
}

function policyError(t: Target, token: string): string | null {
  if (t.paused) return 'Este Vayro está en pausa.';
  if (t.request_policy === 'nobody') return 'Esta persona no acepta solicitudes ahora mismo.';
  if (t.request_policy === 'aftertap' && !verifyTapToken(t.id, token))
    return 'Solo acepta contactos justo después de tocar su funda o escanear su QR. Vuelve a escanearlo.';
  return null;
}

/** Tarjeta exprés: sin cuenta, con consentimiento explícito y límites anti-spam. */
export async function sendLite(_p: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = liteRequestSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const d = parsed.data;
  const ip = await clientIp();
  if (!(await verifyTurnstile(String(fd.get('cf-turnstile-response') ?? '') || null, ip))) return { error: 'No hemos podido comprobar que no eres un robot. Recarga la página.' };

  const target = await loadTarget(d.handle);
  if (!target) return { error: 'Este perfil ya no existe.' };
  const pe = policyError(target, d.t);
  if (pe) return { error: pe };

  const admin = createAdminClient();
  const hash = ipHash(ip);
  const since10m = new Date(Date.now() - 10 * 60_000).toISOString();
  const since24h = new Date(Date.now() - 24 * 3600_000).toISOString();
  const [{ count: recent }, { count: sameTarget }, { count: blocked }] = await Promise.all([
    admin.from('exchange_requests').select('id', { count: 'exact', head: true }).eq('ip_hash', hash).gte('created_at', since10m),
    admin.from('exchange_requests').select('id', { count: 'exact', head: true }).eq('ip_hash', hash).eq('to_profile_id', target.id).gte('created_at', since24h),
    admin.from('blocks').select('id', { count: 'exact', head: true }).eq('owner_id', target.id).eq('blocked_ip_hash', hash),
  ]);
  if ((recent ?? 0) >= 3) return { error: 'Has enviado varios contactos seguidos. Espera unos minutos.' };
  if ((sameTarget ?? 0) >= 2) return { error: 'Ya le has enviado tu contacto. Espera a que lo vea.' };
  // Si te han bloqueado, respondemos igual que si se hubiera enviado: no revelamos el bloqueo.
  if ((blocked ?? 0) > 0) return { ok: true, message: `${target.display_name.split(' ')[0] || 'La otra persona'} decidirá si te guarda.` };

  const { error } = await admin.from('exchange_requests').insert({
    to_profile_id: target.id,
    kind: 'lite',
    name: d.name,
    instagram: d.instagram,
    phone: d.phone,
    message: d.message,
    via: d.via,
    ip_hash: hash,
    consent_at: new Date().toISOString(),
  });
  if (error) return { error: 'No se pudo enviar. Inténtalo de nuevo.' };
  await notify({ profileId: target.id, kind: 'request', title: `${d.name} te ha enviado su contacto`, body: d.message || 'Decide si lo guardas en tu agenda.', href: '/panel' });
  return { ok: true, message: `${target.display_name.split(' ')[0] || 'La otra persona'} decidirá si te guarda. No verá nada más de ti, y si no lo acepta en 30 días se borra.` };
}

/** Usuario de Vayro: envía su tarjeta (el modo que elija). */
export async function sendMine(_p: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getMyProfile();
  if (!me) return { error: 'Inicia sesión para enviar tu perfil.' };
  const handle = String(fd.get('handle') ?? '').toLowerCase();
  const view = viewSchema.safeParse(fd.get('view'));
  if (!view.success) return { error: 'Elige Night o Business.' };
  const target = await loadTarget(handle);
  if (!target) return { error: 'Este perfil ya no existe.' };
  if (target.id === me.id) return { error: 'Es tu propio perfil.' };
  const pe = policyError(target, String(fd.get('t') ?? ''));
  if (pe) return { error: pe };

  const admin = createAdminClient();
  const since1h = new Date(Date.now() - 3600_000).toISOString();
  const [{ count: recent }, { count: blocked }] = await Promise.all([
    admin.from('exchange_requests').select('id', { count: 'exact', head: true }).eq('from_profile_id', me.id).gte('created_at', since1h),
    admin.from('blocks').select('id', { count: 'exact', head: true }).eq('owner_id', target.id).eq('blocked_profile_id', me.id),
  ]);
  if ((recent ?? 0) >= 20) return { error: 'Has enviado muchos perfiles en la última hora. Espera un poco.' };
  const okMsg = `Enviado. ${target.display_name.split(' ')[0] || 'La otra persona'} decidirá si te guarda.`;
  if ((blocked ?? 0) > 0) return { ok: true, message: okMsg };

  const via = ['nfc', 'qr'].includes(String(fd.get('via'))) ? String(fd.get('via')) : 'link';
  const { error } = await admin.from('exchange_requests').insert({
    to_profile_id: target.id,
    from_profile_id: me.id,
    kind: 'tap',
    view: view.data,
    name: me.display_name || me.handle,
    instagram: view.data === 'night' && me.visibility.social.social ? me.social.instagram ?? '' : '',
    message: String(fd.get('message') ?? '').trim().slice(0, 140),
    via,
    consent_at: new Date().toISOString(),
  });
  if (error?.code === '23505') return { ok: true, message: 'Ya se lo habías enviado. Está pendiente de que lo vea.' };
  if (error) return { error: 'No se pudo enviar.' };
  await notify({ profileId: target.id, kind: 'request', title: `${(me.display_name || me.handle).split(' ')[0]} te ha enviado su tarjeta Vayro`, body: 'Si la aceptas, quedáis guardados en la agenda del otro.', href: '/panel' });
  return { ok: true, message: okMsg };
}

/** Guardar el perfil visitado en la agenda propia, con contexto. */
export async function saveToContacts(_p: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getMyProfile();
  if (!me) return { error: 'Inicia sesión para guardar en tu agenda.' };
  const parsed = saveFromProfileSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const d = parsed.data;
  if (!me.categories.includes(d.category)) return { error: 'Categoría no válida.' };
  const r = await resolveProfile(d.handle);
  if (r.kind !== 'found') return { error: 'Este perfil ya no existe.' };
  if (r.row.id === me.id) return { error: 'Es tu propio perfil.' };
  if (r.row.paused) return { error: 'Este Vayro está en pausa.' };

  const snap = contactSnapshot(r.pub);
  const supabase = await createClient();
  const { error } = await supabase.from('contacts').insert({
    owner_id: me.id,
    linked_profile_id: r.row.id,
    name: r.pub.name || r.row.handle,
    ...snap,
    links: { ...snap.links, tap: r.row.handle },
    category: d.category,
    place: d.place,
    note: d.note,
    met_on: localDate(me.timezone),
    reminder_on: d.remind_in ? localDate(me.timezone, d.remind_in) : null,
    reminder_text: d.remind_in ? `Seguimiento con ${(r.pub.name || r.row.handle).split(' ')[0]}` : '',
    source: d.via,
    card: r.pub,
    mode: meetMode(activeView(me), r.view),
  });
  if (error?.code === '23505') return { ok: true, message: 'Ya lo tenías en tu agenda.' };
  if (error) return { error: 'No se pudo guardar.' };
  revalidatePath(`/u/${d.handle}`);
  revalidatePath('/contactos');
  return { ok: true, message: `Guardado en ${d.category}.` };
}

const REASONS = ['impersonation', 'inappropriate', 'spam', 'minor', 'other'] as const;

export async function reportProfile(_p: ActionState, fd: FormData): Promise<ActionState> {
  const reason = String(fd.get('reason') ?? '');
  if (!REASONS.includes(reason as (typeof REASONS)[number])) return { error: 'Elige un motivo.' };
  const target = await loadTarget(String(fd.get('handle') ?? '').toLowerCase());
  if (!target) return { error: 'Este perfil ya no existe.' };
  const admin = createAdminClient();
  const hash = ipHash(await clientIp());
  const { count } = await admin.from('reports').select('id', { count: 'exact', head: true }).eq('ip_hash', hash).gte('created_at', new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= 5) return { error: 'Has enviado varias denuncias. Inténtalo más tarde.' };
  const me = await getMyProfile();
  await admin.from('reports').insert({ target_profile_id: target.id, reason, details: String(fd.get('details') ?? '').slice(0, 500), reporter_id: me?.id ?? null, ip_hash: hash });
  return { ok: true, message: 'Denuncia enviada. La revisamos en menos de 24 horas. El dueño no sabrá quién la envió.' };
}
