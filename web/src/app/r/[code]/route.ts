import { NextResponse, type NextRequest } from 'next/server';
import { promoterByCode, RP_COOKIE } from '@/lib/rrpp';

// Enlace de un RRPP: /r/CODIGO. Guarda el código 30 días y lleva a Salir.
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = decodeURIComponent((await params).code).toUpperCase();
  const res = NextResponse.redirect(new URL('/salir', req.nextUrl.origin));
  try {
    if (await promoterByCode(code)) {
      res.cookies.set(RP_COOKIE, code, { maxAge: 60 * 60 * 24 * 30, httpOnly: true, sameSite: 'lax', secure: req.nextUrl.protocol === 'https:', path: '/' });
    }
  } catch {}
  return res;
}
