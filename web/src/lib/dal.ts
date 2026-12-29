import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { ProfileRow } from '@/lib/profile';

/** Usuario de la sesión, verificado (firma del JWT). null si no hay sesión. */
export const getUserId = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return (data?.claims?.sub as string | undefined) ?? null;
});

export const getUserEmail = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return (data?.claims?.email as string | undefined) ?? null;
});

export async function requireUserId(next?: string): Promise<string> {
  const id = await getUserId();
  if (!id) redirect(next ? `/login?next=${encodeURIComponent(next)}` : '/login');
  return id;
}

export const getMyProfile = cache(async (): Promise<ProfileRow | null> => {
  const id = await getUserId();
  if (!id) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(`No se pudo leer tu perfil: ${error.message}`);
  return (data as ProfileRow | null) ?? null;
});

/** Para páginas privadas: exige sesión y perfil creado. */
export async function requireProfile(next?: string): Promise<ProfileRow> {
  await requireUserId(next);
  const p = await getMyProfile();
  if (!p) redirect('/onboarding');
  return p;
}
