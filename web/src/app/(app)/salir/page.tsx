import type { Metadata } from 'next';
import { requireProfile } from '@/lib/dal';
import { localDate } from '@/lib/contacts';
import { GC_SEED, LPA_CENTER, LPA_KM, zoneOf } from '@/lib/gc';
import { partyNights, pickParty } from '@/lib/plans';
import { createClient } from '@/lib/supabase/server';
import { myLikes } from '@/lib/likes';
import type { FeedItem } from '@/components/Stories';
import type { Vis } from './actions';
import { Salir, type Crew, type Crush, type Party, type Friend, type MyPlan, type NightRow, type Spot, type WeekRow } from './Salir';

export const metadata: Metadata = { title: 'Salir' };

type PlanRow = { night: string; visibility: Vis; venue: { id: string; name: string; lat: number; lng: number } | null };
type Rank = { profile_id: string; handle: string; display_name: string; photo_url: string | null; points: number };
type VenueRow = { id: string; name: string; lat: number; lng: number; kind: string; zone: string; featured: boolean; promo: string; tickets_url?: string; tags?: { addr?: string; what?: string } | null };

export default async function SalirPage({ searchParams }: { searchParams: Promise<{ d?: string; n?: string }> }) {
  const me = await requireProfile('/salir');
  const sp = await searchParams;
  const today = partyToday(me.timezone);
  // Solo jueves, viernes y sábado de esta semana.
  const thisWeek = partyNights(today);
  const from = thisWeek[0];
  const until = thisWeek[2];
  const night = sp.n && /^\d{4}-\d{2}-\d{2}$/.test(sp.n) && thisWeek.includes(sp.n) ? sp.n : pickParty(today);
  const supabase = await createClient();

  const [venues, week, mine, friends, leagues, tonight, feed, crush, nights] = await Promise.all([
    supabase.from('venues').select('id,name,lat,lng,kind,zone,featured,promo,tickets_url,tags').limit(2000)
      .then((r) => (r.error ? supabase.from('venues').select('id,name,lat,lng,kind,zone,featured,promo').limit(2000) : r)),
    supabase.rpc('island_nights', { p_from: from, p_to: until }),
    supabase.from('plans').select('night,visibility,venue:venues(id,name,lat,lng)').gte('night', from).lte('night', until),
    supabase.rpc('friends_week', { p_from: from, p_to: until }),
    supabase.rpc('my_leagues'),
    supabase.rpc('night_venues', { p_night: night, p_lat: LPA_CENTER.lat, p_lng: LPA_CENTER.lng, p_km: LPA_KM }),
    supabase.rpc('status_feed'),
    supabase.rpc('night_crush', { p_night: night }),
    supabase.from('venue_nights').select('venue_id,weekday,night,title,blurb,music,starts,price').or(`night.is.null,night.gte.${today}`).limit(500),
  ]);

  // De momento, solo Las Palmas de Gran Canaria.
  const all: VenueRow[] = venues.error || !venues.data?.length
    ? GC_SEED.map((v) => ({ ...v, kind: 'disco', zone: zoneOf(v.lat, v.lng), featured: false, promo: '' }))
    : (venues.data as VenueRow[]);
  const spots: Spot[] = all
    .filter((v) => (v.zone || zoneOf(v.lat, v.lng)) === 'lpa')
    .map((v) => ({ id: v.id, name: v.name, lat: v.lat, lng: v.lng, zone: 'lpa', club: v.kind === 'disco' || v.kind === 'fiesta', featured: !!v.featured, promo: v.promo ?? '', tickets_url: v.tickets_url ?? '', addr: v.tags?.addr ?? '', what: v.tags?.what ?? '' }));
  const inLpa = new Set(spots.map((s) => s.id));

  // Tu grupo: tus colegas de fiesta y a cuánta gente han conocido este mes.
  const lgs = (leagues.error ? [] : leagues.data ?? []) as { id: string; name: string }[];
  const month = `${today.slice(0, 8)}01`;
  const ranks = await Promise.all(lgs.slice(0, 10).map((l) => supabase.rpc('league_ranking', { p_league: l.id, p_since: month }).then((r) => (r.error ? [] : r.data ?? []) as Rank[])));
  const crewMap = new Map<string, Crew>();
  for (const r of ranks.flat()) {
    if (r.profile_id === me.id) continue;
    const prev = crewMap.get(r.profile_id);
    if (!prev || prev.points < r.points) crewMap.set(r.profile_id, { id: r.profile_id, name: (r.display_name || r.handle).split(' ')[0], photo: r.photo_url, points: r.points });
  }
  const crew = [...crewMap.values()];
  // Gente en común: tus contactos, tu grupo y a quien le has dado me gusta.
  const cts = await supabase.from('contacts').select('linked_profile_id').not('linked_profile_id', 'is', null).limit(3000);
  const likes = Object.fromEntries([...(await myLikes(supabase).catch(() => new Map<string, { mutual: boolean }>())).entries()].map(([k, v]) => [k, v.mutual]));

  const myPlans: MyPlan[] = ((mine.error ? [] : mine.data ?? []) as unknown as PlanRow[])
    .filter((p) => p.venue)
    .map((p) => ({ night: p.night, vis: p.visibility, venue: p.venue! }));

  return (
    <Salir
      today={today}
      start={night}
      focus={sp.d ?? null}
      spots={spots}
      week={((week.error ? [] : week.data ?? []) as WeekRow[]).filter((w) => inLpa.has(w.venue_id))}
      mine={myPlans}
      friends={(friends.error ? [] : friends.data ?? []) as Friend[]}
      likes={likes}
      known={[...new Set([...((cts.data ?? []) as { linked_profile_id: string }[]).map((c) => c.linked_profile_id), ...crew.map((c) => c.id), ...Object.keys(likes)])]}
      parties={(nights.error ? [] : nights.data ?? []) as Party[]}
      initialNight={{ night, rows: ((tonight.error ? [] : tonight.data ?? []) as NightRow[]).filter((r) => inLpa.has(r.venue_id)), crush: (crush.error ? [] : crush.data ?? []) as Crush[] }}
      feed={(feed.error ? [] : feed.data ?? []) as FeedItem[]}
      me={{ id: me.id, name: (me.display_name || me.handle).split(' ')[0], photo: me.photo_url }}
      consented={!!(me as { salir_consent_at?: string | null }).salir_consent_at}
      ready={!mine.error && !week.error}
    />
  );
}

/** La noche de fiesta sigue siendo «hoy» hasta las 8 de la mañana. */
function partyToday(tz: string) {
  return localDate(tz, 0, new Date(Date.now() - 8 * 3600_000));
}
