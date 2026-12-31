'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { getMyProfile } from '@/lib/dal';
import { clientIp } from '@/lib/request';
import { ipHash, verifyTapToken } from '@/lib/tokens';
import { verifyTurnstile } from '@/lib/turnstile';
import { localDate } from '@/lib/contacts';
import { activeView, contactSnapshot, meetMode, VIEW_LABEL } from '@/lib/profile';
import { connectBack, defaultCategory } from '@/lib/connect';
import { notify } from '@/lib/notify';
import { resolveProfile } from '@/lib/public-profile';
import { firstError, liteRequestSchema } from '@/lib/validation';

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
  await notify({ profileId: target.id, kind: 'request', title: `${d.name} te ha enviado su contacto`, body: d.message || 'Decide si lo guardas en tu agenda.', href: '/contactos' });
  return { ok: true, message: `${target.display_name.split(' ')[0] || 'La otra persona'} decidirá si te guarda. No verá nada más de ti, y si no lo acepta en 30 días se borra.` };
}

export type ExchangeState = ActionState & { contactId?: string; already?: boolean; connected?: boolean };

/**
 * Intercambiar tarjetas en un toque (usuario con sesión). Hace tres cosas:
 * 1. Guarda su tarjeta (lo que muestra ahora) en tu agenda.
 * 2. Si esa persona ya te había enviado la suya, cierra el intercambio: los dos quedáis conectados.
 * 3. Si no, le envía tu tarjeta del modo que tienes activo, y decide si te guarda.
 */
export async function exchangeCards(_p: ExchangeState, fd: FormData): Promise<ExchangeState> {
  const me = await getMyProfile();
  if (!me) return { error: 'Inicia sesión para intercambiar tarjetas.' };
  const handle = String(fd.get('handle') ?? '').toLowerCase();
  const message = String(fd.get('message') ?? '').trim().slice(0, 140);
  const via = (['nfc', 'qr'] as const).find((v) => v === fd.get('via')) ?? 'link';
  const r = await resolveProfile(handle);
  if (r.kind !== 'found') return { error: 'Este perfil ya no existe.' };
  if (r.row.id === me.id) return { error: 'Es tu propio perfil.' };
  if (r.row.paused) return { error: 'Este Vayro está en pausa.' };
  const first = (r.pub.name || r.row.handle).split(' ')[0];
  const myView = activeView(me);

  const supabase = await createClient();
  const snap = contactSnapshot(r.pub);
  const { data: c, error } = await supabase
    .from('contacts')
    .insert({
      owner_id: me.id,
      linked_profile_id: r.row.id,
      name: r.pub.name || r.row.handle,
      ...snap,
      links: { ...snap.links, tap: r.row.handle },
      category: defaultCategory(me.categories, r.view),
      note: message ? `Le escribí: «${message}»` : '',
      met_on: localDate(me.timezone),
      source: via,
      card: r.pub,
      mode: meetMode(myView, r.view),
    })
    .select('id')
    .single();
  if (error?.code === '23505') {
    const { data: old } = await supabase.from('contacts').select('id').eq('linked_profile_id', r.row.id).maybeSingle();
    return { ok: true, already: true, contactId: old?.id, message: `Ya tienes a ${first} en tu agenda.` };
  }
  if (error || !c) return { error: 'No se pudo guardar. Inténtalo de nuevo.' };
  revalidatePath('/contactos');
  revalidatePath('/panel');

  const admin = createAdminClient();
  // ¿Ya te había enviado la suya? Entonces el intercambio se cierra aquí.
  const { data: pending } = await admin.from('exchange_requests').select('id').eq('from_profile_id', r.row.id).eq('to_profile_id', me.id).maybeSingle();
  if (pending) {
    await admin.from('exchange_requests').delete().eq('id', pending.id);
    await connectBack(me, r.row.id, myView);
    return { ok: true, connected: true, contactId: c.id, message: `¡Conectados! ${first} te había enviado su tarjeta: ya estáis en la agenda del otro.` };
  }

  const savedOnly = `${first} está en tu agenda.`;
  const pe = policyError({ id: r.row.id, request_policy: r.row.request_policy, display_name: r.row.display_name, paused: r.row.paused }, String(fd.get('t') ?? ''));
  if (pe) return { ok: true, contactId: c.id, message: `${savedOnly} No hemos podido enviarle la tuya: ${pe.charAt(0).toLowerCase()}${pe.slice(1)}` };

  const since1h = new Date(Date.now() - 3600_000).toISOString();
  const [{ count: recent }, { count: blocked }] = await Promise.all([
    admin.from('exchange_requests').select('id', { count: 'exact', head: true }).eq('from_profile_id', me.id).gte('created_at', since1h),
    admin.from('blocks').select('id', { count: 'exact', head: true }).eq('owner_id', r.row.id).eq('blocked_profile_id', me.id),
  ]);
  const okMsg = `${savedOnly} Le ha llegado tu tarjeta ${VIEW_LABEL[myView]}: si la acepta, tú también estarás en la suya.`;
  if ((recent ?? 0) >= 20) return { ok: true, contactId: c.id, message: `${savedOnly} Has enviado muchas tarjetas en la última hora: la tuya no se ha enviado.` };
  // Si te ha bloqueado, respondemos igual que si se hubiera enviado: no revelamos el bloqueo.
  if ((blocked ?? 0) > 0) return { ok: true, contactId: c.id, message: okMsg };

  const { error: re } = await admin.from('exchange_requests').insert({
    to_profile_id: r.row.id,
    from_profile_id: me.id,
    kind: 'tap',
    view: myView,
    name: me.display_name || me.handle,
    instagram: myView === 'night' && me.visibility?.social?.social ? me.social?.instagram ?? '' : '',
    message,
    via,
    consent_at: new Date().toISOString(),
  });
  if (re && re.code !== '23505') return { ok: true, contactId: c.id, message: `${savedOnly} No se pudo enviar la tuya; inténtalo más tarde.` };
  if (!re) await notify({ profileId: r.row.id, kind: 'request', title: `${(me.display_name || me.handle).split(' ')[0]} quiere intercambiar tarjetas`, body: message || 'Si la aceptas, quedáis guardados en la agenda del otro.', href: '/contactos' });
  return { ok: true, contactId: c.id, message: okMsg };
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
