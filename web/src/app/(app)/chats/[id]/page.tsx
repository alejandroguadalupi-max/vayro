import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/Icon';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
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
  const other = c.a_id === me.id ? c.b_id : c.a_id;
  const [{ data: contact }, snap] = await Promise.all([
    supabase.from('contacts').select('id, name').eq('linked_profile_id', other).maybeSingle(),
    chatSnapshot(id),
  ]);
  if (!snap) notFound();
  return (
    <div className="wrap page chatpage">
      <div className="row between" style={{ marginBottom: 10 }}>
        <Link className="btn ghost sm" href="/chats" style={{ paddingLeft: 0 }}><Icon name="back" />Chats</Link>
        {contact && <Link className="btn ghost sm" href={`/contactos/${contact.id}`}>Ver ficha</Link>}
      </div>
      <Chat chatId={id} name={contact?.name ?? 'Tu conexión'} initial={snap} />
    </div>
  );
}
