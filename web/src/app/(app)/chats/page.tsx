import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { Submit } from '@/components/Submit';
import { requireProfile } from '@/lib/dal';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { removePhotos } from '@/lib/uploads';
import { inviteToPlay } from '../afterdark/actions';
import { openChat } from './actions';

export const metadata: Metadata = { title: 'Chats' };

type Chat = { id: string; a_id: string; b_id: string; opened_at: string | null; expires_at: string | null };

/** Borra mensajes y fotos de chats caducados (se hace al pasar por aquí; no hace falta un proceso aparte). */
async function cleanup() {
  try {
    const { data } = await createAdminClient().rpc('chat_cleanup');
    await removePhotos('chat', ((data ?? []) as { photo_path: string }[]).map((r) => r.photo_path));
  } catch {}
}

export default async function ChatsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const me = await requireProfile('/chats');
  const { error } = await searchParams;
  await cleanup();
  const supabase = await createClient();
  const [{ data: conn, error: ce }, { data: chats }] = await Promise.all([
    supabase.rpc('my_connections'),
    supabase.from('chats').select('id,a_id,b_id,opened_at,expires_at'),
  ]);
  const ids = ((conn ?? []) as { profile_id: string }[]).map((r) => r.profile_id);
  const { data: cs } = ids.length
    ? await supabase.from('contacts').select('id,name,linked_profile_id,met_on').in('linked_profile_id', ids).order('met_on', { ascending: false })
    : { data: [] };
  const byOther = new Map(((chats ?? []) as Chat[]).map((c) => [c.a_id === me.id ? c.b_id : c.a_id, c]));
  const now = new Date().getTime();
  const open = (c?: Chat) => !!c?.expires_at && new Date(c.expires_at).getTime() > now;

  const people = (cs ?? []).map((c) => ({ id: c.id as string, name: c.name as string, other: c.linked_profile_id as string, chat: byOther.get(c.linked_profile_id as string) }));
  people.sort((a, b) => Number(open(b.chat)) - Number(open(a.chat)));

  return (
    <div className="wrap page" style={{ maxWidth: 720 }}>
      <div className="ph">
        <div>
          <h1>Chats de la noche</h1>
          <p>Solo con tus conexiones (os habéis intercambiado las tarjetas). Cada chat dura una noche: entre 2 y 4 horas desde el primer mensaje, y después se borra.</p>
        </div>
      </div>
      {error && <p className="notice bad" style={{ marginBottom: 14 }}>{error}</p>}
      {ce ? (
        <div className="empty"><h3>Los chats aún no están activos</h3><p>Falta un paso de configuración en la base de datos.</p></div>
      ) : people.length === 0 ? (
        <div className="empty"><h3>Aún no tienes conexiones</h3><p>Cuando intercambies tarjetas con alguien y los dos estéis en la agenda del otro, podréis chatear y jugar a <Link href="/afterdark">AFTER DARK</Link>.</p></div>
      ) : (
        <div className="list">
          {people.map((p) => {
            const isOpen = open(p.chat);
            // Cerrado «esta noche» (hace menos de 12 h). Pasado ese tiempo se puede abrir otro chat.
            const closed = !!p.chat?.expires_at && !isOpen && now - new Date(p.chat.expires_at).getTime() < 12 * 3600_000;
            return (
              <div className="li" key={p.id} style={{ cursor: 'default' }}>
                <Avatar name={p.name} />
                <span className="t">
                  <b>{p.name}</b>
                  <span>{isOpen ? <span className="chat-live">Chat abierto</span> : closed ? 'El chat de esta noche ya se cerró' : 'Sin chat todavía'}</span>
                </span>
                <span className="row" style={{ flexWrap: 'nowrap' }}>
                  <form action={inviteToPlay}><input type="hidden" name="other" value={p.other} /><Submit className="btn ghost sm" pendingText="…">After Dark</Submit></form>
                  {!closed && (
                    <form action={openChat}><input type="hidden" name="other" value={p.other} /><Submit className="btn sm" pendingText="…"><Icon name="chat" />{isOpen ? 'Abrir' : 'Chatear'}</Submit></form>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
