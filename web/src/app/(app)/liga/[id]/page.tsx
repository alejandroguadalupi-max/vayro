import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { Submit } from '@/components/Submit';
import { requireProfile } from '@/lib/dal';
import { SITE_URL } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';
import { localDate } from '@/lib/contacts';
import { isPeriod, MEDAL, PERIODS, periodStart, withPlaces, type Period, type RankRow } from '@/lib/league';
import { leaveLeague } from '../actions';
import { ShareInvite } from '../Forms';

export const metadata: Metadata = { title: 'Liga Night' };

export default async function LeaguePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ p?: string; nueva?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const me = await requireProfile(`/liga/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const period: Period = isPeriod(sp.p) ? sp.p : 'semana';
  const supabase = await createClient();
  const { data: lg } = await supabase.from('leagues').select('id,name,code,owner_id').eq('id', id).maybeSingle();
  if (!lg) notFound();
  const { data } = await supabase.rpc('league_ranking', { p_league: id, p_since: periodStart(period, localDate(me.timezone)) });
  const rows = withPlaces((data ?? []) as RankRow[]);
  const mine = rows.find((r) => r.profile_id === me.id);
  const leader = rows[0];
  const invite = `${SITE_URL}/liga?unirse=${lg.code}`;

  return (
    <div className="wrap page" style={{ maxWidth: 640 }}>
      <Link className="btn ghost sm" href="/liga" style={{ paddingLeft: 0 }}><Icon name="back" />Ligas</Link>
      <div className="lghero">
        <p className="small" style={{ opacity: 0.75 }}>Liga Night</p>
        <h1 style={{ fontSize: 36, marginTop: 4 }}>{lg.name}</h1>
        <p style={{ marginTop: 10, opacity: 0.85 }}>
          {mine ? (mine.points === 0 ? 'Aún no has sumado puntos en este periodo.' : `Vas ${mine.place}º con ${mine.points} ${mine.points === 1 ? 'punto' : 'puntos'}.`) : ''}
          {leader && leader.points > 0 && leader.profile_id !== me.id ? ` Lidera ${leader.display_name.split(' ')[0] || '@' + leader.handle}.` : ''}
        </p>
        <div className="row" style={{ marginTop: 14 }}>
          <ShareInvite url={invite} code={lg.code} name={lg.name} />
          <span className="lgcode" title="Código de invitación">{lg.code}</span>
        </div>
      </div>

      {sp.nueva && <p className="notice" style={{ marginTop: 14 }}>Liga creada. Pasa el código <b>{lg.code}</b> o el enlace a tus amigos para que se unan.</p>}

      <div className="seg" role="group" aria-label="Periodo" style={{ marginTop: 18 }}>
        {(Object.keys(PERIODS) as Period[]).map((p) => (
          <Link key={p} className={p === period ? 'on' : ''} href={`/liga/${id}${p === 'semana' ? '' : `?p=${p}`}`} aria-pressed={p === period} scroll={false}>{PERIODS[p]}</Link>
        ))}
      </div>

      <ol className="rank">
        {rows.map((r) => (
          <li key={r.profile_id} className={r.profile_id === me.id ? 'me' : ''}>
            <span className="pl">{r.points > 0 && r.place <= 3 ? MEDAL[r.place - 1] : r.place}</span>
            <Avatar name={r.display_name || r.handle} photoUrl={r.photo_url} />
            <span className="t"><b>{r.display_name || `@${r.handle}`}{r.profile_id === me.id ? ' (tú)' : ''}</b><span>{r.nights} {r.nights === 1 ? 'noche' : 'noches'}</span></span>
            <span className="pts">{r.points}<small>pts</small></span>
          </li>
        ))}
      </ol>
      {rows.length === 1 && <p className="small mute" style={{ marginTop: 10, textAlign: 'center' }}>Estás solo en la liga. Invita a tus amigos para empezar el pique.</p>}

      <p className="small mute" style={{ marginTop: 18 }}>Puntos: personas guardadas en modo Night tras un toque, un QR o una tarjeta aceptada. Nadie ve a quién has conocido.</p>
      <form action={leaveLeague} style={{ marginTop: 18 }}>
        <input type="hidden" name="id" value={lg.id} />
        <Submit className="btn ghost sm" pendingText="Saliendo…">Salir de la liga</Submit>
      </form>
    </div>
  );
}
