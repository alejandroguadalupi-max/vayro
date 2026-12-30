'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { SITE_URL } from '@/lib/env';
import { NEXT_COOKIE, safeNext } from '@/lib/next-path';

export type LoginState = { sent?: boolean; email?: string; error?: string };

export async function sendLink(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  if (!z.email().safeParse(email).success) return { error: 'Revisa el email.', email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${SITE_URL}/auth/confirm`, shouldCreateUser: true },
  });
  if (error) {
    const wait = /rate|seconds|security/i.test(error.message);
    return { email, error: wait ? 'Has pedido varios enlaces seguidos. Espera un minuto y vuelve a intentarlo.' : 'No hemos podido enviar el email. Inténtalo de nuevo.' };
  }

  (await cookies()).set(NEXT_COOKIE, safeNext(fd.get('next')), { httpOnly: true, sameSite: 'lax', secure: SITE_URL.startsWith('https'), maxAge: 3600, path: '/' });
  return { sent: true, email };
}

export async function verifyCode(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  const token = String(fd.get('token') ?? '').replace(/\s/g, '');
  if (!/^\d{6,8}$/.test(token)) return { sent: true, email, error: 'Revisa el código: son solo números.' };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) return { sent: true, email, error: 'Código incorrecto o caducado. Pide uno nuevo si hace falta.' };

  const jar = await cookies();
  const next = safeNext(jar.get(NEXT_COOKIE)?.value);
  jar.delete(NEXT_COOKIE);
  redirect(next);
}
