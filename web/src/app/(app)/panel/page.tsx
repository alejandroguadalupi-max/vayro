import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { MeetCalendar, type Met } from '@/components/MeetCalendar';
import { StoryRow, type FeedItem } from '@/components/Stories';
import { getHasPassword, requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { localDate } from '@/lib/contacts';

export const metadata: Metadata = { title: 'Inicio' };

type Row = { id: string; name: string; met_on: string; photo: string | null };
type WeekRow = { night: string; venue_id: string; people: number };

export default async function PanelPage() {
  const me = await requireProfile('/panel');
  const first = me.display_name ? me.display_name.split(' ')[0] : '';
  const today = localDate(me.timezone);
  const supabase = await createClient();
  const [needsPassword, { data }, tonight, myPlan, lpa, feed, mates] = await Promise.all([
    getHasPassword().then((x) => !x),
    // Solo lo que pinta el calendario (sin la tarjeta entera): el último año.
    supabase.from('contacts').select('id,name,met_on,photo:card->>photoUrl').gte('met_on', localDate(me.timezone, -366)).order('met_on', { ascending: false }).limit(800),
    supabase.rpc('island_nights', { p_from: today, p_to: today }),
    supabase.from('plans').select('venue:venues(id,name)').eq('night', today).maybeSingle(),
    supabase.from('venues').select('id,name').eq('zone', 'lpa').order('name').limit(1000),
    supabase.rpc('status_feed'),
    supabase.rpc('friends_week', { p_from: today, p_to: today }),
  ]);
  // Solo Las Palmas: lo de fuera no cuenta.
  const lpaVenues = (lpa.error ? [] : lpa.data ?? []) as { id: string; name: string }[];
  const lpaName = new Map(lpaVenues.map((v) => [v.id, v.name]));
  const rows = ((tonight.error ? [] : tonight.data ?? []) as WeekRow[]).filter((r) => lpaName.has(r.venue_id));
  const going = rows.reduce((a, r) => a + r.people, 0);
  const topId = [...rows].sort((a, b) => b.people - a.people)[0]?.venue_id;
  const topName = topId ? lpaName.get(topId) : undefined;
  const mine = (myPlan.data as { venue?: { id: string; name: string } | null } | null)?.venue ?? null;
  const myVenue = mine?.name ?? null;
  // Tus colegas de la liga que salen esta noche.
  const crew = ((mates.error ? [] : mates.data ?? []) as { profile_id: string; name: string; photo_url: string | null; venue: string }[])
    .filter((f, i, a) => a.findIndex((x) => x.profile_id === f.profile_id) === i);
  const people: Met[] = ((data ?? []) as Row[]).map((r) => ({ id: r.id, name: r.name, photo: r.photo ?? null, day: r.met_on }));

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

      <Link className="hact hscan" href="/escanear">
        <Icon name="scan" />
        <span><b>Escanear su tarjeta</b><small>Os guardáis los dos y se abre vuestro chat</small></span>
      </Link>

      <Link className="hgo" href="/salir">
        <span className="hgo-k">{myVenue ? 'Tu plan de esta noche' : 'Esta noche'}</span>
        {myVenue ? (
          <span className="hgo-v">{myVenue}<Icon name="chev" size={18} /></span>
        ) : (
          <span className="hgo-q"><Icon name="search" size={17} />¿A dónde vas?</span>
        )}
        <span className="hgo-m">
          {crew.length > 0 && (
            <span className="hgo-faces" aria-hidden>{crew.slice(0, 3).map((f) => <Avatar key={f.profile_id} name={f.name} photoUrl={f.photo_url} />)}</span>
          )}
          <span>
            {crew.length > 0
              ? `${crew.length === 1 ? crew[0].name : crew.length === 2 ? `${crew[0].name} y ${crew[1].name}` : `${crew[0].name} y ${crew.length - 1} más`} de tu grupo ${crew.length === 1 ? 'sale' : 'salen'}`
              : going > 0
                ? `${going} ${going === 1 ? 'persona sale' : 'personas salen'} en Las Palmas`
                : 'Mira quién sale en Las Palmas'}
            {crew.length === 0 && going > 0 && topName ? ` · ${topName}, lo más lleno` : ''}
          </span>
        </span>
      </Link>

      <StoryRow
        feed={(feed.error ? [] : feed.data ?? []) as FeedItem[]}
        me={{ id: me.id, name: (me.display_name || me.handle).split(' ')[0], photo: me.photo_url }}
        venues={lpaVenues}
        defaultVenue={mine?.id ?? null}
      />

      <MeetCalendar people={people} today={today} />
    </div>
  );
}
