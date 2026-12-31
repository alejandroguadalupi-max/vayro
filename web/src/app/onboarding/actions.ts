'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getUserId } from '@/lib/dal';
import { handleProblem } from '@/lib/handle';
import { firstError, onboardingSchema } from '@/lib/validation';
import { DEFAULT_VISIBILITY } from '@/lib/profile';
import { NEXT_COOKIE, safeNext } from '@/lib/next-path';

export type OnboardingState = { error?: string; field?: string; values?: Record<string, string> };

export async function createProfile(_prev: OnboardingState, fd: FormData): Promise<OnboardingState> {
  const { password, ...values } = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
  const uid = await getUserId();
  if (!uid) redirect('/login?next=/onboarding');

  const parsed = onboardingSchema.safeParse(values);
  if (!parsed.success) return { error: firstError(parsed.error), field: String(parsed.error.issues[0]?.path[0] ?? ''), values };
  const d = parsed.data;
  const problem = handleProblem(d.handle);
  if (problem) return { error: problem, field: 'handle', values };
  if (password !== undefined && (password.length < 8 || password.length > 72)) return { error: 'La contraseña necesita entre 8 y 72 caracteres.', field: 'password', values };

  let tz = 'Europe/Madrid';
  try {
    if (values.timezone) {
      new Intl.DateTimeFormat('en', { timeZone: values.timezone });
      tz = values.timezone;
    }
  } catch {}

  const supabase = await createClient();
  if (password !== undefined) {
    const { error: pe } = await supabase.auth.updateUser({ password, data: { has_password: true } });
    if (pe) return { error: /weak|pwned|leaked/i.test(pe.message) ? 'Esa contraseña es demasiado fácil o ha aparecido en filtraciones. Prueba otra.' : 'No se pudo guardar la contraseña. Inténtalo de nuevo.', field: 'password', values };
    await supabase.auth.refreshSession();
  }
  const { error } = await supabase.from('profiles').insert({
    id: uid,
    handle: d.handle,
    display_name: d.display_name,
    tagline: d.default_view === 'night' ? d.tagline : '',
    taglines: { [d.default_view]: d.tagline },
    social: d.instagram ? { instagram: d.instagram } : {},
    ...(d.phone
      ? {
          contact: { phone: d.phone },
          visibility: {
            social: { ...DEFAULT_VISIBILITY.social, contact: !!d.show_phone },
            business: { ...DEFAULT_VISIBILITY.business, contact: !!d.show_phone },
          },
        }
      : {}),
    default_view: d.default_view,
    timezone: tz,
  });
  if (error) {
    if (error.code === '23505' && /handle/.test(error.message)) return { error: `@${d.handle} ya está cogido. Prueba otro.`, field: 'handle', values };
    if (error.code === '23505') redirect('/panel'); // el perfil ya existía
    if (/handle_reserved|handle_recently_used/.test(error.message)) return { error: `@${d.handle} no está disponible.`, field: 'handle', values };
    return { error: 'No se pudo crear tu perfil. Inténtalo de nuevo.', values };
  }

  const jar = await cookies();
  const next = safeNext(jar.get(NEXT_COOKIE)?.value);
  jar.delete(NEXT_COOKIE);
  redirect(next === '/onboarding' ? '/panel' : next);
}
