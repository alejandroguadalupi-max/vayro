'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireProfile } from '@/lib/dal';
import { handleProblem, normalizeHandle } from '@/lib/handle';

export type State = { ok?: string; error?: string };

export async function changeHandle(_p: State, fd: FormData): Promise<State> {
  const me = await requireProfile();
  const h = normalizeHandle(String(fd.get('handle') ?? ''));
  if (h === me.handle) return { ok: 'Es tu usuario actual.' };
  const problem = handleProblem(h);
  if (problem) return { error: problem };
  const supabase = await createClient();
  const { error } = await supabase.from('profiles').update({ handle: h }).eq('id', me.id);
  if (error) {
    if (error.code === '23505') return { error: `@${h} ya está cogido.` };
    if (/handle_/.test(error.message)) return { error: `@${h} no está disponible.` };
    return { error: 'No se pudo cambiar.' };
  }
  revalidatePath('/', 'layout');
  return { ok: `Ahora eres @${h}. @${me.handle} redirige al nuevo durante 90 días. Tu funda no cambia.` };
}

export async function savePrivacy(_p: State, fd: FormData): Promise<State> {
  const me = await requireProfile();
  const policy = String(fd.get('request_policy'));
  if (!['anyone', 'aftertap', 'nobody'].includes(policy)) return { error: 'Opción no válida.' };
  const supabase = await createClient();
  const { error } = await supabase
    .from('profiles')
    .update({ request_policy: policy, visit_counter: fd.get('visit_counter') === 'on' })
    .eq('id', me.id);
  if (error) return { error: 'No se pudo guardar.' };
  revalidatePath('/', 'layout');
  return { ok: 'Privacidad guardada.' };
}

const CLAIM_MSG: Record<string, State> = {
  ok: { ok: 'Funda activada. Ya apunta a tu perfil.' },
  already_yours: { ok: 'Esa funda ya es tuya.' },
  invalid: { error: 'Los códigos no coinciden o la funda ya está activada. Tras 5 intentos fallidos se bloquea 1 hora.' },
  rate_limited: { error: 'Demasiados intentos. Vuelve a probar dentro de una hora.' },
  no_profile: { error: 'Primero crea tu perfil.' },
};

export async function claimDevice(_p: State, fd: FormData): Promise<State> {
  await requireProfile();
  const code = String(fd.get('code') ?? '').trim().toUpperCase();
  const activation = String(fd.get('activation') ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code) || !/^[A-Z0-9]{6}$/.test(activation)) return { error: 'Cada código tiene 6 letras o números.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('claim_device', { p_code: code, p_activation: activation });
  if (error) return { error: 'No se pudo activar. Inténtalo de nuevo.' };
  revalidatePath('/ajustes');
  revalidatePath('/panel');
  return CLAIM_MSG[String(data)] ?? { error: 'No se pudo activar.' };
}

export async function setDeviceStatus(fd: FormData) {
  await requireProfile();
  const supabase = await createClient();
  await supabase.rpc('set_device_status', { p_device: String(fd.get('id')), p_status: String(fd.get('status')) });
  revalidatePath('/ajustes');
  revalidatePath('/panel');
}

export async function unblock(fd: FormData) {
  await requireProfile();
  const supabase = await createClient();
  await supabase.from('blocks').delete().eq('id', String(fd.get('id')));
  revalidatePath('/ajustes');
}

/** Borra la cuenta: perfil, agenda, solicitudes, fotos. Las fundas quedan desactivadas. */
export async function deleteAccount(_p: State, fd: FormData): Promise<State> {
  const me = await requireProfile();
  if (String(fd.get('confirm') ?? '').trim().toUpperCase() !== 'ELIMINAR') return { error: 'Escribe ELIMINAR para confirmar.' };
  const admin = createAdminClient();
  await admin.from('devices').update({ status: 'disabled' }).eq('owner_id', me.id);
  const { data: files } = await admin.storage.from('avatars').list(me.id, { limit: 1000 });
  if (files?.length) await admin.storage.from('avatars').remove(files.map((f) => `${me.id}/${f.name}`));
  const { error } = await admin.auth.admin.deleteUser(me.id);
  if (error) return { error: 'No se pudo eliminar la cuenta. Escríbenos y lo hacemos a mano.' };
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/?cuenta=eliminada');
}

/** Crear o cambiar la contraseña. Con ella se entra con email y contraseña, sin esperar códigos. */
export async function setPassword(_p: State, fd: FormData): Promise<State> {
  await requireProfile();
  const pw = String(fd.get('password') ?? '');
  const pw2 = String(fd.get('password2') ?? '');
  if (pw.length < 8) return { error: 'Mínimo 8 caracteres.' };
  if (pw.length > 72) return { error: 'Demasiado larga (máximo 72).' };
  if (pw !== pw2) return { error: 'Las dos contraseñas no coinciden.' };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: pw, data: { has_password: true } });
  if (error) {
    if (/same/i.test(error.message)) return { error: 'Es la misma que ya tenías.' };
    if (/weak|pwned|leaked/i.test(error.message)) return { error: 'Esa contraseña es demasiado fácil o ha aparecido en filtraciones. Prueba otra.' };
    return { error: 'No se pudo guardar. Vuelve a entrar e inténtalo otra vez.' };
  }
  // El token aún lleva los datos viejos: se renueva para que la web sepa ya que tienes contraseña.
  await supabase.auth.refreshSession();
  revalidatePath('/', 'layout');
  return { ok: 'Contraseña guardada. A partir de ahora entras con tu email y esta contraseña.' };
}

/** Cómo usa Vayro: solo para salir, o también para conocer gente (tarjeta, personas, chats, ❤️). */
export async function setMeet(on: boolean): Promise<State> {
  const me = await requireProfile();
  const supabase = await createClient();
  const { error } = await supabase.from('profiles').update({ meet: !!on }).eq('id', me.id);
  if (error) return { error: error.code === '42703' || error.code === 'PGRST204' ? 'Falta un paso en la base de datos.' : 'No se pudo guardar.' };
  revalidatePath('/', 'layout');
  return { ok: on ? 'Modo conocer gente activado.' : 'Ahora usas Vayro solo para salir.' };
}

/** Cuenta en Salir: pública (se ven tus estados) o privada (solo tu nombre y foto). */
export async function setSalirPublic(on: boolean): Promise<State> {
  const me = await requireProfile();
  const supabase = await createClient();
  const { error } = await supabase.from('profiles').update({ salir_public: !!on }).eq('id', me.id);
  if (error) return { error: error.code === '42703' || error.code === 'PGRST204' ? 'Falta un paso en la base de datos.' : 'No se pudo guardar.' };
  revalidatePath('/', 'layout');
  return { ok: on ? 'Cuenta pública: todos ven tus estados.' : 'Cuenta privada: solo tu gente ve tus estados.' };
}
