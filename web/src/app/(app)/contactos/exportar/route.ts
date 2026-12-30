import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { SITE_URL } from '@/lib/env';
import { contactsToCSV, matchesQuery, type ContactRow } from '@/lib/contacts';

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return new NextResponse('Inicia sesión', { status: 401 });
  const { data } = await supabase.from('contacts').select('*').order('met_on', { ascending: false }).limit(5000);
  const sp = req.nextUrl.searchParams;
  const list = ((data ?? []) as ContactRow[]).filter(
    (c) =>
      (!sp.get('cat') || c.category === sp.get('cat')) &&
      (!sp.get('estado') || c.status === sp.get('estado')) &&
      (!sp.get('evento') || c.event === sp.get('evento')) &&
      matchesQuery(c, sp.get('q') ?? ''),
  );
  return new NextResponse(contactsToCSV(list, SITE_URL), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="vayro-contactos.csv"', 'Cache-Control': 'private, no-store' },
  });
}
