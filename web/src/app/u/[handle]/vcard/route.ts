import { NextResponse } from 'next/server';
import { resolveProfile } from '@/lib/public-profile';
import { SITE_URL, SUPABASE_URL } from '@/lib/env';
import { vcardFromPublic, type VcardPhoto } from '@/lib/vcard';

/** La foto va dentro de la vCard para que el móvil la guarde con el contacto. Solo de nuestro almacenamiento. */
async function photoOf(url: string | null): Promise<VcardPhoto | null> {
  if (!url || !SUPABASE_URL || !url.startsWith(`${SUPABASE_URL}/storage/v1/object/public/avatars/`)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !/^image\/(jpeg|png)/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 400_000) return null;
    return { base64: buf.toString('base64'), type: type.includes('png') ? 'PNG' : 'JPEG' };
  } catch {
    return null;
  }
}

export async function GET(_req: Request, { params }: { params: Promise<{ handle: string }> }) {
  const r = await resolveProfile((await params).handle);
  if (r.kind !== 'found' || r.row.paused) return new NextResponse('No encontrado', { status: 404 });
  const photo = await photoOf(r.pub.photoUrl);
  return new NextResponse(vcardFromPublic(r.pub, `${SITE_URL}/@${r.row.handle}`, photo), {
    headers: {
      'Content-Type': 'text/vcard; charset=utf-8',
      'Content-Disposition': `attachment; filename="${r.row.handle}.vcf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
