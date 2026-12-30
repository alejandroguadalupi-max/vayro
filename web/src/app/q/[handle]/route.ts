import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { signTapToken } from '@/lib/tokens';

// URL del QR: /q/usuario. Igual que el chip, añade el código temporal de "toque".
export async function GET(req: NextRequest, { params }: { params: Promise<{ handle: string }> }) {
  const handle = (await params).handle.toLowerCase();
  const save = req.nextUrl.searchParams.get('guardar') === '1' ? '&guardar=1' : '';
  let path = `/@${handle}`;
  if (/^[a-z0-9._]{3,24}$/.test(handle)) {
    const { data } = await createAdminClient().from('profiles').select('id, paused').eq('handle', handle).maybeSingle();
    if (data?.paused) path = '/pausado';
    else if (data) path = `/@${handle}?via=qr&t=${signTapToken(data.id)}${save}`;
  }
  const res = NextResponse.redirect(new URL(path, req.url), 302);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
