import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { Submit } from '@/components/Submit';
import { localDate } from '@/lib/contacts';
import { requireProfile } from '@/lib/dal';
import { SITE_URL } from '@/lib/env';
import { partyNights } from '@/lib/plans';
import { createClient } from '@/lib/supabase/server';
import { leaveLeague } from './actions';
import { LeagueForms, ShareLeague } from './Forms';
import { GroupNight, type Member } from './GroupNight';

export const metadata: Metadata = { title: 'Tu grupo' };

type League = { id: string; name: string; code: string; members?: number };

export default async function GroupPage({ searchParams }: { searchParams: Promise<{ codigo?: string; unirse?: string }> }) {
  const me = await requireProfile('/liga');
  const sp = await searchParams;
  const supabase = await createClient();
  const mine = await supabase.rpc('my_leagues');
  const leagues = (mine.error ? [] : mine.data ?? []) as League[];
  const joinCode = (sp.unirse ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const current = leagues.find((l) => l.code === (sp.codigo ?? '').toUpperCase()) ?? leagues[0] ?? null;
  const today = localDate(me.timezone);
  const nights = partyNights(today);

  let data: Record<string, Member[]> = {};
  let venues: { id: string; name: string }[] = [];
  if (current) {
    const [rows, vs] = await Promise.all([
      Promise.all(nights.map((n) => supabase.rpc('group_night', { p_league: current.id, p_night: n }).then((r) => [n, (r.error ? [] : r.data ?? []) as Member[]] as const))),
      supabase.from('venues').select('id,name').eq('zone', 'lpa').in('kind', ['disco', 'fiesta']).order('name').limit(300),
    ]);
    data = Object.fromEntries(rows);
    venues = (vs.data ?? []) as { id: string; name: string }[];
  }

  return (
    <div className="wrap page grp" style={{ maxWidth: 620 }}>
      {current ? (
        <>
          <header className="grp-h">
            <div>
              <small>Tu grupo</small>
              <h1>{current.name}</h1>
            </div>
            <ShareLeague name={current.name} code={current.code} url={`${SITE_URL}/liga?unirse=${current.code}`} />
          </header>
          {leagues.length > 1 && (
            <div className="lgtabs" role="tablist">
              {leagues.map((l) => (
                <Link key={l.id} href={`/liga?codigo=${l.code}`} className={l.id === current.id ? 'on' : ''} role="tab" aria-selected={l.id === current.id}>{l.name}</Link>
              ))}
            </div>
          )}
          <GroupNight league={current.id} nights={nights} today={today} data={data} venues={venues} />
          <details className="grp-more">
            <summary>Crear otro grupo o unirme a otro</summary>
            <LeagueForms code={joinCode || undefined} />
          </details>
          <form action={leaveLeague} className="lgleave">
            <input type="hidden" name="id" value={current.id} />
            <Submit className="btn ghost sm" pendingText="Saliendo…">Salir de este grupo</Submit>
          </form>
        </>
      ) : (
        <>
          <div className="grp-empty">
            <span><Icon name="people" size={26} /></span>
            <h1>Tu grupo de fiesta</h1>
            <p>Mete a los amigos con los que sueles salir. Cada jueves, viernes y sábado votáis a dónde vais y veis quién se apunta.</p>
          </div>
          <LeagueForms code={joinCode || undefined} open={!joinCode} />
        </>
      )}
    </div>
  );
}
