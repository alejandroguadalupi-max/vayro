import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireProfile } from '@/lib/dal';
import { localDate } from '@/lib/contacts';
import { addDays, nightChip } from '@/lib/plans';
import { createClient } from '@/lib/supabase/server';
import { myLikes } from '@/lib/likes';
import { chatSnapshot } from '../actions';
import { Chat } from '../Chat';

export const metadata: Metadata = { title: 'Chat' };

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireProfile(`/chats/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: c } = await supabase.from('chats').select('a_id, b_id').eq('id', id).maybeSingle();
  if (!c) notFound();
  const other = (c.a_id === me.id ? c.b_id : c.a_id) as string;
  const today = localDate(me.timezone);
  const [{ data: contact }, { data: prof }, snap, likes, cp] = await Promise.all([
    supabase.from('contacts').select('id, name').eq('linked_profile_id', other).maybeSingle(),
    supabase.rpc('my_chats').then((r) => ({ data: ((r.data ?? []) as { chat_id: string; other_name: string; other_photo: string | null }[]).find((x) => x.chat_id === id) ?? null })),
    chatSnapshot(id),
    myLikes(supabase),
    supabase.rpc('chat_plans', { p_from: today, p_to: addDays(today, 6) }),
  ]);
  const p = ((cp.error ? [] : cp.data ?? []) as { other_id: string; night: string; venue: string }[]).find((x) => x.other_id === other);
  const plan = p ? `${p.night === today ? 'Esta noche' : nightChip(p.night, today)} va a ${p.venue}` : null;
  const l = likes.get(other);
  if (!snap) notFound();
  return (
    <div className="igpage">
      <Chat chatId={id} me={me.id} name={contact?.name ?? prof?.other_name ?? 'Tu conexión'} photo={prof?.other_photo ?? null} otherId={other} contactId={contact?.id ?? null} initial={snap} like={{ liked: !!l, mutual: !!l?.mutual }} plan={plan} />
    </div>
  );
}
