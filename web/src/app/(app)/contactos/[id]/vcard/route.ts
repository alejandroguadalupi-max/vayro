import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { SITE_URL } from '@/lib/env';
import { vcardFromContact } from '@/lib/vcard';
import type { ContactRow } from '@/lib/contacts';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from('contacts').select('*').eq('id', id).maybeSingle();
  if (!data) return new NextResponse('No encontrado', { status: 404 });
  const c = data as ContactRow;
  const file = c.name.normalize('NFD').replace(/[^\w]+/g, '_').replace(/^_|_$/g, '') || 'contacto';
  return new NextResponse(vcardFromContact(c, SITE_URL), {
    headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'Content-Disposition': `attachment; filename="${file}.vcf"`, 'Cache-Control': 'private, no-store' },
  });
}
