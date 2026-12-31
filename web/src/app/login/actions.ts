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

  // Si viene de «olvidé la contraseña», al entrar va directo a crear una nueva.
  const after = fd.get('reset') === '1' ? '/ajustes?contrasena=1' : safeNext(fd.get('next'));
  (await cookies()).set(NEXT_COOKIE, after, { httpOnly: true, sameSite: 'lax', secure: SITE_URL.startsWith('https'), maxAge: 3600, path: '/' });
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

/** Entrar con email y contraseña (cuentas que ya la han creado). La sesión queda guardada en el dispositivo. */
export async function signInPassword(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  const password = String(fd.get('password') ?? '');
  if (!z.email().safeParse(email).success) return { error: 'Revisa el email.', email };
  if (!password) return { error: 'Escribe tu contraseña.', email };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (/rate|too many/i.test(error.message)) return { email, error: 'Demasiados intentos. Espera un minuto.' };
    return { email, error: 'Email o contraseña incorrectos. Si aún no has creado contraseña, entra con un código.' };
  }
  redirect(safeNext(fd.get('next')));
}
