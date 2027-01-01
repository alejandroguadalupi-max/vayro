import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { MeetCalendar, type Met } from '@/components/MeetCalendar';
import { ModeChooser } from '@/components/ModeChooser';
import { StoryRow, type FeedItem } from '@/components/Stories';
import { getHasPassword, requireProfile } from '@/lib/dal';
import { meets } from '@/lib/profile';
import { createClient } from '@/lib/supabase/server';
import { localDate } from '@/lib/contacts';
import { nightPhrase } from '@/lib/plans';

export const metadata: Metadata = { title: 'Inicio' };

type Row = { id: string; name: string; met_on: string; photo: string | null };
type WeekRow = { night: string; venue_id: string; people: number };
type V = { id: string; name: string; tickets_url?: string };

const flames = (n: number) => (n >= 30 ? '🔥🔥🔥' : n >= 12 ? '🔥🔥' : n >= 4 ? '🔥' : '');

export default async function PanelPage() {
  const me = await requireProfile('/panel');
  const first = me.display_name ? me.display_name.split(' ')[0] : '';
  const meet = meets(me);
  const today = localDate(me.timezone);
  const supabase = await createClient();
  const [needsPassword, cal, tonight, myPlan, feed, tix] = await Promise.all([
    getHasPassword().then((x) => !x),
    // Solo lo que pinta el calendario (sin la tarjeta entera): el último año.
    meet
      ? supabase.from('contacts').select('id,name,met_on,photo:card->>photoUrl').gte('met_on', localDate(me.timezone, -366)).order('met_on', { ascending: false }).limit(800).then((r) => r.data ?? [])
      : Promise.resolve([]),
    supabase.rpc('island_nights', { p_from: today, p_to: today }),
    supabase.from('plans').select('venue:venues(id,name)').eq('night', today).maybeSingle(),
    supabase.rpc('status_feed'),
    supabase.from('venues').select('id,name,tickets_url').neq('tickets_url', '').limit(3),
  ]);
  const rows = (tonight.error ? [] : tonight.data ?? []) as WeekRow[];
  const going = rows.reduce((a, r) => a + r.people, 0);
  const top = [...rows].sort((a, b) => b.people - a.people).slice(0, 3);
  const { data: topV } = top.length ? await supabase.from('venues').select('id,name').in('id', top.map((t) => t.venue_id)) : { data: [] };
  const vname = new Map(((topV ?? []) as V[]).map((v) => [v.id, v.name]));
  const myVenue = (myPlan.data as { venue?: { id: string; name: string } | null } | null)?.venue ?? null;
  const people: Met[] = (cal as Row[]).map((r) => ({ id: r.id, name: r.name, photo: r.photo ?? null, day: r.met_on }));
  const max = top[0]?.people || 1;
  const phrase = nightPhrase(today, today);
  const tickets = (tix.error ? [] : tix.data ?? []) as V[];

  return (
    <div className="wrap page home">
      {needsPassword && (
        <Link className="notice pwnotice" href="/ajustes#contrasena">
          <Icon name="lock" /> <span><b>Crea una contraseña</b> para entrar sin esperar el código del correo.</span> <Icon name="chev" />
        </Link>
      )}
      <div className="hhead">
        <p className="hkick"><Icon name="moon" size={14} /> Night</p>
        <h1>{first ? `Esta noche, ${first}` : 'Esta noche'}</h1>
      </div>

      {me.meet == null && 'meet' in me && <ModeChooser />}

      <Link className="hs" href="/salir">
        <span className="hs-top">
          <span className="hs-k"><Icon name="pin" size={13} /> Gran Canaria · {phrase}</span>
          <span className="hs-go">Salir <Icon name="chev" size={14} /></span>
        </span>
        <span className="hs-big">
          <b>{going}</b>
          <span>{going === 1 ? 'persona sale' : 'personas salen'}<br />{phrase}</span>
        </span>
        {top.length > 0 ? (
          <span className="hs-top3">
            {top.map((t, i) => (
              <span key={t.venue_id} className="hs-v">
                <i>{i + 1}</i>
                <span className="hs-vn">{vname.get(t.venue_id) ?? 'Discoteca'} {flames(t.people)}</span>
                <span className="hs-bar"><em style={{ width: `${Math.max(10, (t.people / max) * 100)}%` }} /></span>
                <b>{t.people}</b>
              </span>
            ))}
          </span>
        ) : (
          <span className="hs-empty">Aún nadie ha dicho dónde sale. Sé el primero y verás quién se apunta.</span>
        )}
        <span className={`hs-me${myVenue ? ' on' : ''}`}>
          {myVenue ? <>🎉 Vas a <b>{myVenue.name}</b></> : <>¿A dónde vas tú? <b>Apúntate</b></>}
        </span>
      </Link>

      {tickets.map((t) => (
        <a key={t.id} className="sx-tix hs-tix" href={t.tickets_url} target="_blank" rel="noopener sponsored">
          <span className="sx-tix-t"><span className="sx-tix-ic">🎟️</span><span><b>Entradas para {t.name}</b><small>Cómpralas aquí antes de ir</small></span></span>
          <span className="btn acc sm">Comprar</span>
        </a>
      ))}

      {!feed.error && (
        <StoryRow
          feed={(feed.data ?? []) as FeedItem[]}
          me={{ id: me.id, name: first || me.handle, photo: me.photo_url }}
          venues={myVenue ? [myVenue] : []}
          defaultVenue={myVenue?.id ?? null}
        />
      )}

      {meet ? (
        <>
          <Link className="hact hscan" href="/escanear">
            <Icon name="scan" />
            <span><b>Escanear su tarjeta</b><small>Os guardáis los dos y se abre vuestro chat</small></span>
          </Link>
          <MeetCalendar people={people} today={today} />
        </>
      ) : (
        <Link className="hact" href="/liga">
          <Icon name="trophy" />
          <span><b>Tu liga</b><small>Mira a dónde salen tus amigos esta semana</small></span>
        </Link>
      )}
    </div>
  );
}
