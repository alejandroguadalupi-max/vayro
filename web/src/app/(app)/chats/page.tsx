import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { MatchMark } from '@/components/LikeButton';
import { Icon } from '@/components/Icon';
import { requireProfile } from '@/lib/dal';
import { localDate } from '@/lib/contacts';
import { addDays, nightChip } from '@/lib/plans';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { myLikes } from '@/lib/likes';
import { removePhotos } from '@/lib/uploads';
import { openChat } from './actions';
import { NotifyPermission } from './NotifyPermission';

export const metadata: Metadata = { title: 'Chats' };

type Row = {
  chat_id: string; other_id: string; other_name: string; other_photo: string | null;
  opened_at: string | null; expires_at: string | null;
  last_body: string | null; last_photo: boolean | null; last_mine: boolean | null; last_at: string | null;
  unread: number; other_typing: boolean;
};

/** Borra mensajes y fotos de chats caducados (se hace al pasar por aquí; no hace falta un proceso aparte). */
async function cleanup() {
  try {
    const { data } = await createAdminClient().rpc('chat_cleanup');
    await removePhotos('chat', ((data ?? []) as { photo_path: string }[]).map((r) => r.photo_path));
  } catch {}
}

function left(iso: string, now: number) {
  const m = Math.max(1, Math.round((new Date(iso).getTime() - now) / 60_000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim();
}

function ago(iso: string, now: number) {
  const m = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (m < 1) return 'ahora';
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h`;
}

export default async function ChatsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const me = await requireProfile('/chats');
  const today = localDate(me.timezone);
  const { error } = await searchParams;
  await cleanup();
  const supabase = await createClient();
  const [{ data: chatData, error: ce }, { data: conn }, likes, cp] = await Promise.all([supabase.rpc('my_chats'), supabase.rpc('my_connections'), myLikes(supabase), supabase.rpc('chat_plans', { p_from: today, p_to: addDays(today, 6) })]);
  // A dónde sale cada uno (si lo deja ver): la próxima noche de esta semana.
  const plans = new Map(((cp.error ? [] : cp.data ?? []) as { other_id: string; night: string; venue: string }[]).map((p) => [p.other_id, p]));
  const now = new Date().getTime();
  // Os gustáis (es mutuo): solo es un aviso; el chat caduca igual.
  const kept = (r: Row) => !!likes.get(r.other_id)?.mutual;
  const isOpen = (r: Row) => (!!r.expires_at && new Date(r.expires_at).getTime() > now);
  const chats = ((chatData ?? []) as Row[]).filter((r) => r.last_at || isOpen(r));
  const withChat = new Set(chats.map((r) => r.other_id));
  const ids = ((conn ?? []) as { profile_id: string }[]).map((r) => r.profile_id).filter((id) => !withChat.has(id));
  const { data: cs } = ids.length
    ? await supabase.from('contacts').select('id,name,linked_profile_id,card').in('linked_profile_id', ids).order('created_at', { ascending: false })
    : { data: [] };
  const fresh = (cs ?? []) as { id: string; name: string; linked_profile_id: string; card: { photoUrl?: string | null } | null }[];

  return (
    <div className="wrap page igl" style={{ maxWidth: 680 }}>
      <div className="ph" style={{ marginBottom: 8 }}>
        <div>
          <h1>Chats</h1>
          <p>Al abrir un chat giráis la <b>ruleta</b>: os da <b>de 2 a 5 horas</b> para hablar esa noche. Después se borra todo.</p>
        </div>
      </div>
      {error && <p className="notice bad" style={{ marginBottom: 14 }}>{error}</p>}
      <NotifyPermission />

      {ce ? (
        <div className="empty"><h3>Los chats aún no están activos</h3><p>Falta un paso de configuración en la base de datos.</p></div>
      ) : (
        <>
          {fresh.length > 0 && (
            <section aria-label="Conexiones sin chat">
              <p className="sec-t" style={{ marginTop: 6 }}>Escribe a</p>
              <div className="faces">
                {fresh.map((p) => (
                  <form key={p.id} action={openChat} className="face">
                    <input type="hidden" name="other" value={p.linked_profile_id} />
                    <button type="submit" aria-label={`Escribir a ${p.name}`}>
                      <span className="ring on"><Avatar name={p.name} photoUrl={p.card?.photoUrl ?? null} size="md" /></span>
                      <span>{p.name.split(' ')[0]}</span>
                    </button>
                  </form>
                ))}
              </div>
            </section>
          )}

          <p className="sec-t">Mensajes</p>
          {chats.length === 0 ? (
            <div className="empty">
              <h3>Sin conversaciones</h3>
              <p>
                {fresh.length
                  ? 'Toca a alguien de arriba, girad la ruleta y a ver cuánto tiempo os toca.'
                  : 'Cuando intercambies tarjetas con alguien que tenga Vayro, podréis escribiros aquí esa noche (de 2 a 5 horas, lo decide la ruleta).'}
              </p>
            </div>
          ) : (
            <div className="iglist">
              {chats.map((r) => {
                const open = isOpen(r);
                const unread = r.unread > 0 && open;
                const line = r.other_typing && open
                  ? <span className="typing">Escribiendo…</span>
                  : !open
                    ? 'Chat cerrado · se borró al terminar la noche'
                    : r.last_at
                      ? <>{r.last_mine ? 'Tú: ' : ''}{r.last_photo && !r.last_body ? 'Foto' : r.last_body}{unread && r.unread > 1 ? ` · ${r.unread} nuevos` : ''}</>
                      : 'Gira la ruleta y escribe';
                return (
                  <Link key={r.chat_id} href={`/chats/${r.chat_id}`} className={`igrow ${unread ? 'unread' : ''} ${open ? '' : 'off'}`}>
                    <span className={`ring ${unread ? 'on' : ''}`}><Avatar name={r.other_name} photoUrl={r.other_photo} size="md" /></span>
                    <span className="t">
                      <b>{r.other_name}{kept(r) && <> <MatchMark size={12} /></>}{plans.get(r.other_id) && <small className="igplan"><Icon name="pin" size={11} />{plans.get(r.other_id)!.venue}{plans.get(r.other_id)!.night === today ? '' : ` · ${nightChip(plans.get(r.other_id)!.night, today)}`}</small>}</b>
                      <span><span className="ell">{line}</span>{r.last_at && open && <span className="when"> · {ago(r.last_at, now)}</span>}</span>
                    </span>
                    {unread ? <i className="udot" aria-label="Sin leer" /> : null}
                    {open && r.expires_at && <span className={`igleft ${new Date(r.expires_at).getTime() - now < 30 * 60_000 ? 'urgent' : ''}`} title="Tiempo hasta que se cierra"><Icon name="clock" size={13} />{left(r.expires_at, now)}</span>}
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
