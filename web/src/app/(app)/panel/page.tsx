import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { getHasPassword, requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { dayDiff, localDate, relativeDay, type ContactRow } from '@/lib/contacts';
import { activeView, asView, type ProfileRow } from '@/lib/profile';
import { reminderDone } from '../actions';

export const metadata: Metadata = { title: 'Inicio' };

type ChatRow = { chat_id: string; other_name: string; other_photo: string | null; expires_at: string | null; last_body: string | null; last_photo: boolean; last_mine: boolean; last_at: string | null; unread: number };
type GameRow = { id: string; status: string; other_name: string; invited_me: boolean | null };

export default async function PanelPage() {
  const me = await requireProfile('/panel');
  const view = activeView(me);
  const first = me.display_name ? me.display_name.split(' ')[0] : '';
  const needsPassword = !(await getHasPassword());

  return (
    <div className="wrap page home">
      {needsPassword && (
        <Link className="notice pwnotice" href="/ajustes#contrasena">
          <Icon name="lock" /> <span><b>Crea una contraseña</b> para entrar sin esperar el código del correo.</span> <Icon name="chev" />
        </Link>
      )}
      {view === 'night' ? <NightHome me={me} first={first} /> : <BusinessHome me={me} first={first} />}
    </div>
  );
}

function Actions({ view }: { view: 'night' | 'business' }) {
  return (
    <div className="hacts">
      <Link className="hact main" href="/qr">
        <Icon name="qr" />
        <span><b>Enseñar mi tarjeta</b><small>{view === 'night' ? 'Que te escaneen y os guardáis' : 'Tu QR, listo para escanear'}</small></span>
      </Link>
      <Link className="hact" href="/escanear">
        <Icon name="scan" />
        <span><b>Escanear</b><small>Su QR</small></span>
      </Link>
    </div>
  );
}

async function NightHome({ me, first }: { me: ProfileRow; first: string }) {
  const supabase = await createClient();
  const since = localDate(me.timezone, -1);
  const [chats, games, tonight] = await Promise.all([
    supabase.rpc('my_chats'),
    supabase.rpc('ad_my_games'),
    supabase.from('contacts').select('id,name,met_on,place,mode,linked_profile_id').gte('met_on', since).order('created_at', { ascending: false }).limit(30),
  ]);
  const now = new Date().getTime();
  const open = ((chats.data ?? []) as ChatRow[]).filter((c) => c.expires_at && new Date(c.expires_at).getTime() > now && c.last_at);
  const invites = ((games.data ?? []) as GameRow[]).filter((g) => g.status === 'invited' && g.invited_me);
  const live = ((games.data ?? []) as GameRow[]).filter((g) => g.status === 'ready' || g.status === 'revealed');
  const people = ((tonight.data ?? []) as Pick<ContactRow, 'id' | 'name' | 'met_on' | 'place' | 'mode' | 'linked_profile_id'>[]).filter((c) => asView(c.mode) === 'night');

  return (
    <>
      <div className="hhead">
        <p className="hkick"><Icon name="moon" size={14} /> Night</p>
        <h1>{first ? `Esta noche, ${first}` : 'Esta noche'}</h1>
      </div>
      <Actions view="night" />

      {invites.map((g) => (
        <Link key={g.id} className="hinvite" href={`/afterdark/${g.id}`}>
          <span className="hinvite-cards" aria-hidden><i /><i /></span>
          <span><b>{g.other_name.split(' ')[0]} te invita a AFTER DARK</b><small>Toca para jugar</small></span>
          <Icon name="chev" />
        </Link>
      ))}
      {live.map((g) => (
        <Link key={g.id} className="hinvite" href={`/afterdark/${g.id}`}>
          <span className="hinvite-cards" aria-hidden><i /><i /></span>
          <span><b>Partida con {g.other_name.split(' ')[0]}</b><small>{g.status === 'ready' ? 'Las cartas están listas' : 'En juego'}</small></span>
          <Icon name="chev" />
        </Link>
      ))}

      {open.length > 0 && (
        <section>
          <div className="hsec"><h2>Chats abiertos</h2><Link href="/chats">Ver todos</Link></div>
          <div className="list">
            {open.slice(0, 4).map((c) => (
              <Link key={c.chat_id} className={`li chatrow ${c.unread ? 'unread' : ''}`} href={`/chats/${c.chat_id}`} style={{ textDecoration: 'none' }}>
                <span className={`ring ${c.unread ? 'on' : ''}`}><Avatar name={c.other_name} photoUrl={c.other_photo} /></span>
                <span className="t">
                  <b>{c.other_name}</b>
                  <span>{c.last_mine ? 'Tú: ' : ''}{c.last_photo && !c.last_body ? 'Foto' : c.last_body}</span>
                </span>
                {c.unread > 0 ? <i className="udot" aria-label={`${c.unread} sin leer`} /> : <Icon name="chev" />}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="hsec"><h2>Gente de esta noche</h2>{people.length > 0 && <Link href="/contactos">Ver todas</Link>}</div>
        {people.length === 0 ? (
          <div className="empty slim">
            <p>Todavía nadie. Enseña tu tarjeta o escanea la de alguien: os guardáis los dos y podéis chatear y jugar a AFTER DARK.</p>
          </div>
        ) : (
          <div className="faces">
            {people.slice(0, 12).map((c) => (
              <Link key={c.id} href={`/contactos/${c.id}`} className="face">
                <Avatar name={c.name} size="md" />
                <span>{c.name.split(' ')[0]}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

async function BusinessHome({ me, first }: { me: ProfileRow; first: string }) {
  const supabase = await createClient();
  const today = localDate(me.timezone);
  const [reminders, recent] = await Promise.all([
    supabase.from('contacts').select('*').eq('mode', 'business').not('reminder_on', 'is', null).eq('reminder_done', false).order('reminder_on').limit(8),
    supabase.from('contacts').select('*').eq('mode', 'business').order('met_on', { ascending: false }).order('created_at', { ascending: false }).limit(6),
  ]);
  const rems = (reminders.data ?? []) as ContactRow[];
  const recents = (recent.data ?? []) as ContactRow[];

  return (
    <>
      <div className="hhead">
        <p className="hkick"><Icon name="brief" size={14} /> Business</p>
        <h1>Hola{first ? `, ${first}` : ''}</h1>
      </div>
      <Actions view="business" />

      {rems.length > 0 && (
        <section>
          <div className="hsec"><h2>Pendiente</h2></div>
          <div className="list">
            {rems.map((c) => {
              const n = dayDiff(c.reminder_on!, today);
              return (
                <div className="li" key={c.id}>
                  <Avatar name={c.name} />
                  <Link className="t" href={`/contactos/${c.id}`} style={{ textDecoration: 'none' }}>
                    <b>{c.reminder_text || `Escribir a ${c.name}`}</b>
                    <span>{[c.name, c.company].filter(Boolean).join(' · ')}</span>
                  </Link>
                  <span className={`tag ${n < 0 ? 'bad' : n === 0 ? 'warn' : ''}`}>{n < 0 ? `Vencido ${relativeDay(c.reminder_on!, today)}` : relativeDay(c.reminder_on!, today)}</span>
                  <form action={reminderDone}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className="icobtn" type="submit" aria-label="Marcar como hecho" title="Hecho"><Icon name="check" /></button>
                  </form>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <div className="hsec"><h2>Últimos contactos</h2>{recents.length > 0 && <Link href="/contactos">Ver todos</Link>}</div>
        {recents.length === 0 ? (
          <div className="empty slim"><p>Aún no has guardado a nadie en Business. Enseña tu tarjeta en tu próximo evento o escanea la de alguien.</p></div>
        ) : (
          <div className="list">
            {recents.map((c) => (
              <Link className="li" key={c.id} href={`/contactos/${c.id}`} style={{ textDecoration: 'none' }}>
                <Avatar name={c.name} />
                <span className="t"><b>{c.name}</b><span>{[[c.role, c.company].filter(Boolean).join(' en '), c.event || c.place, relativeDay(c.met_on, today)].filter(Boolean).join(' · ')}</span></span>
                <Icon name="chev" />
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
