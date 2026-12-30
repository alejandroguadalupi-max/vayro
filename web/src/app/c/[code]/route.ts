import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { signTapToken } from '@/lib/tokens';

// URL grabada en el chip NFC: /c/8F3K2Q. No cambia nunca; aquí se decide adónde va.
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  const save = req.nextUrl.searchParams.get('guardar') === '1' ? '&guardar=1' : '';
  const to = (path: string) => {
    const res = NextResponse.redirect(new URL(path, req.url), 302);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  };
  if (!/^[A-Z0-9]{6}$/.test(code)) return to('/desactivada');

  const admin = createAdminClient();
  const { data } = await admin.from('devices').select('status, owner_id, profiles(handle, paused)').eq('code', code).maybeSingle();
  if (!data) return to('/desactivada');
  if (data.status === 'unclaimed') return to(`/activar?code=${code}`);
  const owner = data.profiles as unknown as { handle: string; paused: boolean } | null;
  if (data.status !== 'active' || !data.owner_id || !owner) return to('/desactivada');
  if (owner.paused) return to('/pausado');
  return to(`/@${owner.handle}?via=nfc&t=${signTapToken(data.owner_id)}${save}`);
}
