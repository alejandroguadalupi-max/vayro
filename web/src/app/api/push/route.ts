import { NextResponse } from 'next/server';
import { cleanNotice } from '@/lib/clean';
import { pushTo } from '@/lib/push';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * La base de datos llama aquí con el id de cada aviso nuevo. Solo se manda a su dueño, una vez,
 * y solo si es reciente: aunque alguien conociera un id, como mucho repetiría un aviso a quien ya lo tenía.
 */
export async function POST(req: Request) {
  const j = (await req.json().catch(() => null)) as { id?: unknown } | null;
  const id = typeof j?.id === 'string' && /^[0-9a-f-]{36}$/i.test(j.id) ? j.id : null;
  if (!id) return NextResponse.json({ ok: false }, { status: 400 });
  const db = createAdminClient();
  const since = new Date(Date.now() - 5 * 60_000).toISOString();
  const { data } = await db
    .from('notifications')
    .update({ pushed_at: new Date().toISOString() })
    .eq('id', id)
    .is('pushed_at', null)
    .is('read_at', null)
    .gte('created_at', since)
    .select('profile_id,title,body,href')
    .maybeSingle();
  if (!data) return NextResponse.json({ ok: true, sent: 0 });
  const url = data.href || '/avisos';
  // Los mensajes del grupo se agrupan: cada uno sustituye al anterior de ese chat, como en Instagram.
  const sent = await pushTo(data.profile_id, { title: cleanNotice(data.title), body: cleanNotice(data.body ?? ''), url, tag: url });
  return NextResponse.json({ ok: true, sent });
}
