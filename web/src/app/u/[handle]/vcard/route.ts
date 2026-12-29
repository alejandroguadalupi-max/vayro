import { NextResponse } from 'next/server';
import { resolveProfile } from '@/lib/public-profile';
import { SITE_URL } from '@/lib/env';
import { vcardFromPublic } from '@/lib/vcard';

export async function GET(_req: Request, { params }: { params: Promise<{ handle: string }> }) {
  const r = await resolveProfile((await params).handle);
  if (r.kind !== 'found') return new NextResponse('No encontrado', { status: 404 });
  return new NextResponse(vcardFromPublic(r.pub, `${SITE_URL}/@${r.row.handle}`), {
    headers: {
      'Content-Type': 'text/vcard; charset=utf-8',
      'Content-Disposition': `attachment; filename="${r.row.handle}.vcf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
