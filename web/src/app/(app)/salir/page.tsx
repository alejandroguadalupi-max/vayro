import type { Metadata } from 'next';
import { requireProfile } from '@/lib/dal';
import { localDate } from '@/lib/contacts';
import { GC_CENTER, GC_SEED, zoneOf } from '@/lib/gc';
import { addDays, defaultNight } from '@/lib/plans';
import { createClient } from '@/lib/supabase/server';
import type { FeedItem } from '@/components/Stories';
import { Salir, type Friend, type MyPlan, type NightRow, type Spot, type WeekRow } from './Salir';

export const metadata: Metadata = { title: 'Salir' };

type PlanRow = { night: string; venue: { id: string; name: string; lat: number; lng: number } | null };
type VenueRow = Omit<Spot, 'addr'> & { kind: string; tags?: { addr?: string } | null };

export default async function SalirPage({ searchParams }: { searchParams: Promise<{ d?: string; n?: string }> }) {
  const me = await requireProfile('/salir');
  const sp = await searchParams;
  const today = localDate(me.timezone);
  const until = addDays(today, 6);
  const night = sp.n && /^\d{4}-\d{2}-\d{2}$/.test(sp.n) && sp.n >= today && sp.n <= until ? sp.n : defaultNight(today);
  const supabase = await createClient();

  const [venues, week, mine, friends, leagues, tonight, feed] = await Promise.all([
    supabase.from('venues').select('id,name,lat,lng,kind,zone,featured,promo,tickets_url,tags').limit(2000)
      .then((r) => (r.error ? supabase.from('venues').select('id,name,lat,lng,kind,zone,featured,promo').limit(2000) : r)),
    supabase.rpc('island_nights', { p_from: today, p_to: until }),
    supabase.from('plans').select('night,venue:venues(id,name,lat,lng)').gte('night', today).lte('night', until),
    supabase.rpc('friends_week', { p_from: today, p_to: until }),
    supabase.from('league_members').select('league_id', { count: 'exact', head: true }).eq('profile_id', me.id),
    supabase.rpc('night_venues', { p_night: night, p_lat: GC_CENTER.lat, p_lng: GC_CENTER.lng, p_km: 60 }),
    supabase.rpc('status_feed'),
  ]);

  // Sin la migración nueva: las discotecas de partida, para que al menos se vea el mapa.
  const spots: Spot[] = venues.error || !venues.data?.length
    ? GC_SEED.map((v) => ({ ...v, zone: zoneOf(v.lat, v.lng), featured: false, promo: '', tickets_url: '', addr: '' }))
    : (venues.data as VenueRow[])
        .filter((v) => v.kind === 'disco' || v.kind === 'fiesta')
        .map((v) => ({ id: v.id, name: v.name, lat: v.lat, lng: v.lng, zone: v.zone || zoneOf(v.lat, v.lng), featured: !!v.featured, promo: v.promo ?? '', tickets_url: v.tickets_url ?? '', addr: v.tags?.addr ?? '' }));

  const myPlans: MyPlan[] = ((mine.error ? [] : mine.data ?? []) as unknown as PlanRow[])
    .filter((p) => p.venue)
    .map((p) => ({ night: p.night, venue: p.venue! }));

  return (
    <Salir
      today={today}
      start={night}
      focus={sp.d ?? null}
      spots={spots}
      week={(week.error ? [] : week.data ?? []) as WeekRow[]}
      mine={myPlans}
      friends={(friends.error ? [] : friends.data ?? []) as Friend[]}
      hasLeague={(leagues.count ?? 0) > 0}
      initialNight={{ night, rows: (tonight.error ? [] : tonight.data ?? []) as NightRow[] }}
      feed={(feed.error ? [] : feed.data ?? []) as FeedItem[]}
      me={{ id: me.id, name: (me.display_name || me.handle).split(' ')[0], photo: me.photo_url }}
      isPublic={me.salir_public !== false}
      ready={!mine.error && !week.error}
    />
  );
}
