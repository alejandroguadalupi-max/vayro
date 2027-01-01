import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { Submit } from '@/components/Submit';
import { localDate } from '@/lib/contacts';
import { requireProfile } from '@/lib/dal';
import { SITE_URL } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';
import { leaveLeague } from './actions';
import { LeagueForms, ShareLeague } from './Forms';

export const metadata: Metadata = { title: 'Liga' };

type League = { id: string; name: string; code: string; members?: number };
type Rank = { profile_id: string; handle: string; display_name: string; photo_url: string | null; points: number; nights: number };

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Primer día del mes (YYYY-MM-01) desplazado `k` meses. */
function monthStart(today: string, k = 0): string {
  const [y, m] = today.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + k, 1));
  return d.toISOString().slice(0, 10);
}

export default async function LeaguePage({ searchParams }: { searchParams: Promise<{ codigo?: string; unirse?: string }> }) {
  const me = await requireProfile('/liga');
  const sp = await searchParams;
  const supabase = await createClient();

  // Con la última migración trae el número de miembros; sin ella, al menos las ligas.
  let leagues: League[] = [];
  const mine = await supabase.rpc('my_leagues');
  if (!mine.error) leagues = (mine.data ?? []) as League[];
  else leagues = (((await supabase.from('leagues').select('id,name,code,created_at').order('created_at')).data ?? []) as League[]);

  const joinCode = (sp.unirse ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const current = leagues.find((l) => l.code === (sp.codigo ?? '').toUpperCase()) ?? leagues[0] ?? null;

  const today = localDate(me.timezone);
  const since = monthStart(today);
  const next = monthStart(today, 1);
  const prev = monthStart(today, -1);
  const daysLeft = Math.round((Date.parse(next) - Date.parse(today)) / 864e5);
  const month = MONTHS[Number(today.slice(5, 7)) - 1];
  const prevMonth = MONTHS[Number(prev.slice(5, 7)) - 1];

  let ranking: Rank[] = [];
  let lastWinner: Rank | null = null;
  if (current) {
    const [now, last] = await Promise.all([
      supabase.rpc('league_ranking', { p_league: current.id, p_since: since }),
      supabase.rpc('league_ranking', { p_league: current.id, p_since: prev, p_until: since }),
    ]);
    ranking = (now.data ?? []) as Rank[];
    const l = (last.error ? [] : (last.data ?? [])) as Rank[];
    lastWinner = l[0] && l[0].points > 0 ? l[0] : null;
  }
  const myPos = ranking.findIndex((r) => r.profile_id === me.id);
  const leader = ranking[0];

  return (
    <div className="wrap page liga" style={{ maxWidth: 620 }}>
      <div className="ph">
        <div>
          <h1>Liga</h1>
          <p>Tus colegas de fiesta: a dónde sale cada uno y quién conoce a más gente este mes. Solo se ven los totales, nunca a quién.</p>
        </div>
      </div>

      {leagues.length > 1 && (
        <div className="lgtabs" role="tablist">
          {leagues.map((l) => (
            <Link key={l.id} href={`/liga?codigo=${l.code}`} className={l.id === current?.id ? 'on' : ''} role="tab" aria-selected={l.id === current?.id}>{l.name}</Link>
          ))}
        </div>
      )}

      {current ? (
        <section className="lgcard">
          <header className="lghead">
            <div>
              <span className="lgkick">{month} · {daysLeft === 1 ? 'último día' : `quedan ${daysLeft} días`}</span>
              <h2>{current.name}</h2>
            </div>
            <ShareLeague name={current.name} code={current.code} url={`${SITE_URL}/liga?unirse=${current.code}`} />
          </header>

          {lastWinner && (
            <p className="lgwin">En {prevMonth} {lastWinner.profile_id === me.id ? <>ganaste <b>tú</b></> : <>ganó <b>{(lastWinner.display_name || lastWinner.handle).split(' ')[0]}</b></>} con {lastWinner.points} {lastWinner.points === 1 ? 'persona' : 'personas'}</p>
          )}

          <ol className="lgrank">
            {ranking.map((r, i) => {
              const isMe = r.profile_id === me.id;
              const nm = isMe ? 'Tú' : r.display_name || `@${r.handle}`;
              const pct = leader?.points ? Math.max(6, Math.round((r.points / leader.points) * 100)) : 6;
              return (
                <li key={r.profile_id} className={isMe ? 'me' : ''}>
                  <span className={`lgpos${r.points > 0 && i < 3 ? ` top t${i + 1}` : ''}`}>{i + 1}</span>
                  <Avatar name={r.display_name || r.handle} photoUrl={r.photo_url} />
                  <span className="lgwho">
                    <b>{nm}</b>
                    <span className="lgbar"><i style={{ width: `${pct}%` }} /></span>
                  </span>
                  <span className="lgpts"><b>{r.points}</b><small>{r.nights} {r.nights === 1 ? 'noche' : 'noches'}</small></span>
                </li>
              );
            })}
          </ol>
          {ranking.length === 1 && <p className="small mute" style={{ marginTop: 12 }}>Estás tú solo. Invita a tus amigos con el código.</p>}
          {myPos > 0 && leader && <p className="small mute" style={{ marginTop: 12 }}>Te faltan {leader.points - ranking[myPos].points + 1} para ponerte primero.</p>}
          <p className="small mute" style={{ marginTop: 12 }}>Cuenta cada persona con la que intercambias la tarjeta en persona. El ranking empieza de cero cada mes.</p>

          <form action={leaveLeague} className="lgleave">
            <input type="hidden" name="id" value={current.id} />
            <Submit className="btn ghost sm" pendingText="Saliendo…">Salir de esta liga</Submit>
          </form>
        </section>
      ) : (
        <div className="empty lgempty">
          <span className="lgtrophy" aria-hidden><Icon name="trophy" size={26} /></span>
          <h3>Crea tu liga con tus amigos</h3>
          <p>Cada mes, un ranking de quién ha conocido a más gente. Pásales el código y que empiece la competición.</p>
        </div>
      )}

      <LeagueForms code={joinCode || undefined} />
    </div>
  );
}
