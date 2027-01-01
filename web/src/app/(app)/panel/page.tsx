import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { MeetCalendar, type Met } from '@/components/MeetCalendar';
import { Plans, type FriendPlan, type MyPlan, type PopularPlan } from '@/components/Plans';
import { getHasPassword, requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { localDate } from '@/lib/contacts';
import { addDays, defaultNight } from '@/lib/plans';

export const metadata: Metadata = { title: 'Inicio' };

type Row = { id: string; name: string; met_on: string; photo: string | null };
type FRow = { profile_id: string; handle: string; display_name: string; photo_url: string | null; night: string; place: string; place_key: string };
type PRow = { night: string; place: string; place_key: string; people: number };

export default async function PanelPage() {
  const me = await requireProfile('/panel');
  const first = me.display_name ? me.display_name.split(' ')[0] : '';
  const today = localDate(me.timezone);
  const supabase = await createClient();
  const until = addDays(today, 6);
  const [needsPassword, { data }, minePlans, friendPlans, popularPlans, leagues] = await Promise.all([
    getHasPassword().then((x) => !x),
    // Solo lo que pinta el calendario (sin la tarjeta entera): el último año.
    supabase.from('contacts').select('id,name,met_on,photo:card->>photoUrl').gte('met_on', localDate(me.timezone, -366)).order('met_on', { ascending: false }).limit(800),
    supabase.from('plans').select('night,place').gte('night', today).lte('night', until),
    supabase.rpc('friends_plans', { p_from: today, p_to: until }),
    supabase.rpc('popular_plans', { p_from: today, p_to: until }),
    supabase.from('league_members').select('league_id', { count: 'exact', head: true }).eq('profile_id', me.id),
  ]);
  const mine: MyPlan[] = (minePlans.data ?? []) as MyPlan[];
  const friends: FriendPlan[] = ((friendPlans.error ? [] : friendPlans.data ?? []) as FRow[]).map((r) => ({
    id: r.profile_id, handle: r.handle, name: r.display_name || r.handle, photo: r.photo_url, night: r.night, place: r.place, key: r.place_key,
  }));
  const popular: PopularPlan[] = ((popularPlans.error ? [] : popularPlans.data ?? []) as PRow[]).map((r) => ({ night: r.night, place: r.place, key: r.place_key, people: r.people }));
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

      <Plans
        today={today}
        start={defaultNight(today)}
        mine={mine}
        friends={friends}
        popular={popular}
        hasLeague={(leagues.count ?? 0) > 0}
        ready={!minePlans.error}
      />

      <MeetCalendar people={people} today={today} />
    </div>
  );
}
