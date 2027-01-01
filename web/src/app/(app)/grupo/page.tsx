import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { localDate } from '@/lib/contacts';
import { requireProfile } from '@/lib/dal';
import { SITE_URL } from '@/lib/env';
import { addDays, partyNights, pickParty } from '@/lib/plans';
import { createClient } from '@/lib/supabase/server';
import { signedUrls } from '@/lib/uploads';
import { syncOuting } from '@/lib/outing';
import { groupFeed, type Post } from './actions';
import { LeagueForms, LeaveGroup, ShareLeague } from './Forms';
import { GroupNight, type GState, type Member } from './GroupNight';

export const metadata: Metadata = { title: 'Tu grupo' };

type League = { id: string; name: string; code: string };
type Mem = { night: string; people: number; posts: number; photos: number; cover: string | null; venues: string | null };

/** La noche de fiesta sigue siendo «hoy» hasta las 8 de la mañana. */
function partyToday(tz: string) {
  return localDate(tz, 0, new Date(Date.now() - 8 * 3600_000));
}

const short = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/\./g, '');

export default async function GroupPage({ searchParams }: { searchParams: Promise<{ g?: string; codigo?: string; unirse?: string; n?: string; foto?: string }> }) {
  const me = await requireProfile('/grupo');
  const sp = await searchParams;
  const supabase = await createClient();
  const mine = await supabase.rpc('my_leagues');
  const leagues = (mine.error ? [] : mine.data ?? []) as League[];
  const joinCode = (sp.unirse ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const want = (sp.g ?? sp.codigo ?? '').toUpperCase();
  const current = leagues.find((l) => l.code === want) ?? leagues[0] ?? null;
  const today = partyToday(me.timezone);
  const week = partyNights(today);

  if (!current) {
    return (
      <div className="wrap page grp" style={{ maxWidth: 620 }}>
        <div className="grp-empty">
          <span><Icon name="people" size={26} /></span>
          <h1>Tu grupo de fiesta</h1>
          <p>Mete a los amigos con los que sales. Cada noche, los que salen dicen a dónde van y tienen su chat, sus fotos y una foto de grupo sorpresa que queda de recuerdo.</p>
        </div>
        <LeagueForms code={joinCode || undefined} open={!joinCode} />
      </div>
    );
  }

  const memRes = await supabase.rpc('group_memories', { p_league: current.id });
  const mems = (memRes.error ? [] : memRes.data ?? []) as Mem[];
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(sp.n ?? '') ? sp.n! : null;
  const night = asked && (week.includes(asked) || mems.some((m) => m.night === asked)) ? asked : pickParty(today);
  const memory = night < today || !week.includes(night);
  const open = night >= addDays(today, -3);

  const [rows, st, posts, vs, plan] = await Promise.all([
    supabase.rpc('group_night', { p_league: current.id, p_night: night }),
    supabase.rpc('group_state', { p_league: current.id, p_night: night }),
    groupFeed(current.id, night, null),
    supabase.from('venues').select('id,name').eq('zone', 'lpa').order('name').limit(600),
    supabase.from('plans').select('venue_id').eq('profile_id', me.id).eq('night', night).maybeSingle(),
  ]);
  let members = (rows.error ? [] : rows.data ?? []) as Member[];
  // Si te apuntaste en Salir antes de que estuvieran conectados, aparece también aquí.
  const planVenue = (plan.data as { venue_id: string } | null)?.venue_id ?? null;
  if (planVenue && night >= today && members.some((m) => m.me && !m.going)) {
    await syncOuting(supabase, me.id, night, planVenue, { plan: false });
    const again = await supabase.rpc('group_night', { p_league: current.id, p_night: night });
    if (!again.error) members = (again.data ?? []) as Member[];
  }
  const state = ((st.data ?? [])[0] as GState | undefined) ?? { joined: false, moment_at: null, moment_open: false };
  const venues = (vs.data ?? []) as { id: string; name: string }[];
  const past = mems.filter((m) => m.night < today);
  const covers = await signedUrls('grupo', past.map((m) => m.cover).filter((c): c is string => !!c));

  return (
    <div className="wrap page grp" style={{ maxWidth: 620 }}>
      <header className="grp-h">
        <div className="grp-id">
          <small>Tu grupo</small>
          <h1>{current.name}</h1>
          <span className="grp-faces" aria-hidden>{members.slice(0, 6).map((m) => <Avatar key={m.profile_id} name={m.name} photoUrl={m.photo_url} />)}</span>
          <span className="grp-n">{members.length} {members.length === 1 ? 'miembro' : 'miembros'}</span>
        </div>
        <ShareLeague name={current.name} code={current.code} url={`${SITE_URL}/grupo?unirse=${current.code}`} />
      </header>
      {leagues.length > 1 && (
        <div className="lgtabs" role="tablist">
          {leagues.map((l) => (
            <Link key={l.id} href={`/grupo?g=${l.code}`} className={l.id === current.id ? 'on' : ''} role="tab" aria-selected={l.id === current.id}>{l.name}</Link>
          ))}
        </div>
      )}

      <GroupNight
        key={`${current.id}:${night}`}
        league={current.id}
        code={current.code}
        name={current.name}
        night={night}
        today={today}
        week={week}
        memory={memory}
        open={open}
        tz={me.timezone}
        members={members}
        state={state}
        posts={(posts ?? []) as Post[]}
        venues={venues}
        myPlan={planVenue}
        focusPhoto={sp.foto === '1'}
      />

      {past.length > 0 && (
        <section className="grp-mem" aria-label="Recuerdos">
          <h2>Recuerdos</h2>
          <ul>
            {past.map((m) => {
              const src = m.cover ? covers.get(m.cover) : null;
              return (
                <li key={m.night}>
                  <Link href={`/grupo?g=${current.code}&n=${m.night}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {src ? <img src={src} alt="" loading="lazy" /> : <span className="grp-mem-ph"><Icon name="image" size={22} /></span>}
                    <span className="grp-mem-t">
                      <b>{short(m.night)}</b>
                      <small>{m.photos ? `${m.photos} ${m.photos === 1 ? 'foto' : 'fotos'}` : m.venues ?? `${m.people} salisteis`}</small>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <details className="grp-more">
        <summary>Crear otro grupo o unirme a otro</summary>
        <LeagueForms code={joinCode || undefined} />
      </details>
      <LeaveGroup id={current.id} name={current.name} />
    </div>
  );
}
