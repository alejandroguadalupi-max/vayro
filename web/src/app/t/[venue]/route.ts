import { NextResponse, type NextRequest } from 'next/server';
import { getUserId } from '@/lib/dal';
import { promoterByCode, RP_COOKIE } from '@/lib/rrpp';
import { createAdminClient } from '@/lib/supabase/admin';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const SAFE = /^https:\/\/[^\s]+$/;

// Botón "Entradas": apunta el clic y manda a la web de venta. Si llegaste por un RRPP
// y tiene enlace propio para esa discoteca, vas al suyo (así se lleva la comisión).
export async function GET(req: NextRequest, { params }: { params: Promise<{ venue: string }> }) {
  const venueId = decodeURIComponent((await params).venue);
  const back = NextResponse.redirect(new URL('/salir', req.nextUrl.origin));
  if (!/^(osm:[nwr][0-9]{1,15}|vy:[0-9a-f-]{36})$/.test(venueId)) return back;
  try {
    const admin = createAdminClient();
    const { data: v } = await admin.from('venues').select('id,tickets_url').eq('id', venueId).maybeSingle();
    const me = await getUserId();
    let promoter: string | null = null;
    if (me) {
      const { data: r } = await admin.from('referrals').select('promoter_id').eq('profile_id', me).maybeSingle();
      promoter = (r?.promoter_id as string | undefined) ?? null;
    }
    if (!promoter) promoter = (await promoterByCode(req.cookies.get(RP_COOKIE)?.value?.toUpperCase() ?? ''))?.id ?? null;
    let url = (v?.tickets_url as string | undefined) || '';
    if (promoter) {
      const { data: l } = await admin.from('promoter_links').select('url').eq('promoter_id', promoter).eq('venue_id', venueId).maybeSingle();
      if (l?.url) url = l.url as string;
    }
    if (!v || !SAFE.test(url)) return back;
    const n = req.nextUrl.searchParams.get('n');
    await admin.from('ticket_clicks').insert({ profile_id: me, venue_id: venueId, night: n && DAY.test(n) ? n : null, promoter_id: promoter });
    return NextResponse.redirect(url);
  } catch {
    return back;
  }
}
