import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { NEXT_COOKIE, safeNext } from '@/lib/next-path';

// Destino del enlace del email. Admite token_hash (funciona en otro navegador) y code (PKCE).
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;
  const code = url.searchParams.get('code');
  const supabase = await createClient();

  let ok = false;
  if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  else if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;

  if (!ok) return NextResponse.redirect(new URL('/login?error=link', url.origin));

  const next = safeNext(request.cookies.get(NEXT_COOKIE)?.value);
  const res = NextResponse.redirect(new URL(next, url.origin));
  res.cookies.delete(NEXT_COOKIE);
  return res;
}
