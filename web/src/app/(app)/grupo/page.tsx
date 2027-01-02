import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { PushCard } from '@/components/Push';
import { localDate } from '@/lib/contacts';
import { requireProfile } from '@/lib/dal';
import { SITE_URL } from '@/lib/env';
import { addDays, partyNights, pickParty } from '@/lib/plans';
import { createClient } from '@/lib/supabase/server';
import { signedUrls } from '@/lib/uploads';
import { syncOuting } from '@/lib/outing';
import { groupFeed, type Post } from './actions';
import { GroupHead, LeagueForms, LeaveGroup, ShareLeague } from './Forms';
import { GroupNight, Mvp, type GState, type Member, type MvpRow } from './GroupNight';
import { Summaries } from './NightStory';
import { purgeExpiredNights } from '@/lib/group-purge';

export const metadata: Metadata = { title: 'Tu grupo' };

type League = { id: string; name: string; code: string };
type Mem = { night: string; people: number; posts: number; photos: number; cover: string | null; venues: string | null; cover_video?: boolean };

/** La noche de fiesta sigue siendo «hoy» hasta las 8 de la mañana. */
function partyToday(tz: string) {
  return localDate(tz, 0, new Date(Date.now() - 8 * 3600_000));
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const dayName = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('es-ES', { weekday: 'long', timeZone: 'UTC' });
const shortDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/\./g, '');

export default async function GroupPage({ searchParams }: { searchParams: Promise<{ g?: string; codigo?: string; unirse?: string; n?: string; foto?: string; chat?: string }> }) {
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

  // Lo que tiene más de 48 horas desde que acabó la noche, fuera.
  await purgeExpiredNights(addDays(today, -2));
  const photoRes = await supabase.from('leagues').select('photo_url').eq('id', current.id).maybeSingle();
  const groupPhoto = photoRes.error ? null : ((photoRes.data as { photo_url?: string | null } | null)?.photo_url ?? null);
  const memRes = await supabase.rpc('group_memories', { p_league: current.id });
  const mems = (memRes.error ? [] : memRes.data ?? []) as Mem[];
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(sp.n ?? '') ? sp.n! : null;
  const night = asked && (week.includes(asked) || mems.some((m) => m.night === asked)) ? asked : pickParty(today);
  const memory = night < today || !week.includes(night);
  const open = night >= addDays(today, -2);

  const [rows, st, posts, vs, plan, mv] = await Promise.all([
    supabase.rpc('group_night', { p_league: current.id, p_night: night }),
    supabase.rpc('group_state', { p_league: current.id, p_night: night }),
    groupFeed(current.id, night, null),
    supabase.from('venues').select('id,name').eq('zone', 'lpa').order('name').limit(600),
    supabase.from('plans').select('venue_id').eq('profile_id', me.id).eq('night', night).maybeSingle(),
    night < today ? supabase.rpc('group_mvp_results', { p_league: current.id, p_night: night }) : Promise.resolve({ data: [], error: null }),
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
  const past = mems.filter((m) => m.night < today && m.photos > 0);

  // MVP de la última noche que saliste con el grupo (si no es la que estás viendo): se vota desde arriba.
  const lastOut = mems.find((m) => m.night < today && m.people >= 2)?.night ?? null;
  let mvpLast: { night: string; going: Member[]; rows: MvpRow[] } | null = null;
  if (lastOut && lastOut !== night) {
    const [gn, res] = await Promise.all([
      supabase.rpc('group_night', { p_league: current.id, p_night: lastOut }),
      supabase.rpc('group_mvp_results', { p_league: current.id, p_night: lastOut }),
    ]);
    const going = ((gn.error ? [] : gn.data ?? []) as Member[]).filter((m) => m.going);
    if (!res.error && going.some((m) => m.me) && going.some((m) => !m.me)) mvpLast = { night: lastOut, going, rows: (res.data ?? []) as MvpRow[] };
  }
  const covers = await signedUrls('grupo', past.map((m) => m.cover).filter((c): c is string => !!c));

  return (
    <div className="wrap page grp" style={{ maxWidth: 620 }}>
      <GroupHead id={current.id} me={me.id} name={current.name} photo={groupPhoto} members={members.length} faces={members.map((m) => ({ id: m.profile_id, name: m.name, photo: m.photo_url }))}>
        <ShareLeague name={current.name} code={current.code} url={`${SITE_URL}/grupo?unirse=${current.code}`} />
      </GroupHead>
      {leagues.length > 1 && (
        <div className="lgtabs" role="tablist">
          {leagues.map((l) => (
            <Link key={l.id} href={`/grupo?g=${l.code}`} className={l.id === current.id ? 'on' : ''} role="tab" aria-selected={l.id === current.id}>{l.name}</Link>
          ))}
        </div>
      )}

      <PushCard text="Para enterarte al momento de los mensajes del grupo y de la foto de grupo sorpresa." />
      <Summaries league={current.id} tz={me.timezone} items={past.map((m) => ({ night: m.night, label: cap(shortDay(m.night)), cover: m.cover ? covers.get(m.cover) ?? null : null, coverVideo: !!m.cover_video, photos: m.photos, people: m.people }))} />

      {mvpLast && (
        <Mvp
          key={`mvp-${mvpLast.night}`}
          id="mvp"
          league={current.id}
          night={mvpLast.night}
          going={mvpLast.going}
          initial={mvpLast.rows}
          title={mvpLast.night === addDays(today, -1) ? 'MVP de anoche' : `MVP del ${dayName(mvpLast.night)}`}
        />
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
        mvp={(mv.error ? [] : mv.data ?? []) as MvpRow[]}
        focusPhoto={sp.foto === '1' || sp.chat === '1'}
      />

      <details className="grp-more">
        <summary>Crear otro grupo o unirme a otro</summary>
        <LeagueForms code={joinCode || undefined} />
      </details>
      <LeaveGroup id={current.id} name={current.name} />
    </div>
  );
}
