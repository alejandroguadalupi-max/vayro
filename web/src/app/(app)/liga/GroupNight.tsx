'use client';

import Link from 'next/link';
import { useMemo, useState, useTransition } from 'react';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { partyLabel } from '@/lib/plans';
import { groupVote } from './actions';

export type Member = { profile_id: string; name: string; photo_url: string | null; ig: string | null; venue_id: string | null; venue: string | null; vote_id: string | null; vote: string | null; me: boolean };
type Opt = { id: string; name: string };

/** Una noche del grupo: quién va a dónde y la votación de a dónde salís. */
export function GroupNight({ league, nights, today, data, venues }: { league: string; nights: string[]; today: string; data: Record<string, Member[]>; venues: Opt[] }) {
  const [sel, setSel] = useState(nights[0]);
  const [votes, setVotes] = useState<Record<string, Member[]>>(data);
  const [pick, setPick] = useState('');
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();
  const members = useMemo(() => votes[sel] ?? [], [votes, sel]);
  const meRow = members.find((m) => m.me);
  const name = (id: string) => venues.find((v) => v.id === id)?.name ?? members.find((m) => m.vote_id === id)?.vote ?? members.find((m) => m.venue_id === id)?.venue ?? '';

  // Votos + planes: cada uno cuenta en el sitio que ha votado (o, si no ha votado, en el que va).
  const tally = useMemo(() => {
    const t = new Map<string, Member[]>();
    for (const m of members) {
      const v = m.vote_id ?? m.venue_id;
      if (v) t.set(v, [...(t.get(v) ?? []), m]);
    }
    return [...t.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [members]);
  const top = tally[0];
  const undecided = members.filter((m) => !m.vote_id && !m.venue_id);

  const vote = (venue: string | null) => {
    setErr('');
    const before = votes;
    setVotes((v) => ({ ...v, [sel]: (v[sel] ?? []).map((m) => (m.me ? { ...m, vote_id: venue, vote: venue ? name(venue) : null } : m)) }));
    setPick('');
    start(async () => {
      const r = await groupVote(league, sel, venue);
      if (!r.ok) {
        setVotes(before);
        setErr(r.error ?? 'No se pudo votar.');
      }
    });
  };

  return (
    <div className="gn">
      <div className="so-days" role="tablist" aria-label="Noche">
        {nights.map((d) => (
          <button key={d} type="button" role="tab" aria-selected={d === sel} className={d === sel ? 'on' : ''} onClick={() => setSel(d)}>
            <b>{partyLabel(d, today).day}</b><small>{partyLabel(d, today).sub}</small>
          </button>
        ))}
      </div>

      <section className="gn-vote">
        <h2>¿Dónde salís?</h2>
        {tally.length === 0 ? (
          <p className="so-empty">Nadie ha votado todavía. Propón un sitio y que voten los demás.</p>
        ) : (
          <ul className="gn-tally">
            {tally.map(([id, who], k) => {
              const mine = (meRow?.vote_id ?? meRow?.venue_id) === id;
              return (
                <li key={id} className={k === 0 ? 'lead' : ''}>
                  <div className="gn-row">
                    <span className="gn-name"><b>{name(id)}</b><small>{who.length} {who.length === 1 ? 'voto' : 'votos'}</small></span>
                    <span className="gn-faces">{who.slice(0, 4).map((m) => <Avatar key={m.profile_id} name={m.name} photoUrl={m.photo_url} />)}</span>
                    <button type="button" className={`gn-btn${mine ? ' on' : ''}`} onClick={() => vote(mine ? null : id)} disabled={pending}>{mine ? <><Icon name="check" size={14} />Votado</> : 'Votar'}</button>
                  </div>
                  <i className="gn-bar" style={{ width: `${Math.round((who.length / Math.max(1, members.length)) * 100)}%` }} />
                </li>
              );
            })}
          </ul>
        )}
        <div className="gn-add">
          <select className="in" value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Proponer un sitio">
            <option value="">Proponer otro sitio…</option>
            {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
          <button type="button" className="btn acc" onClick={() => pick && vote(pick)} disabled={!pick || pending}>Votar</button>
        </div>
        {err && <p className="plerr" role="alert">{err}</p>}
        {top && top[1].length >= 2 && (
          <Link className="gn-go" href={`/salir?d=${encodeURIComponent(top[0])}&n=${sel}`}>
            <span><small>Gana de momento</small><b>{name(top[0])}</b></span>
            <span className="gn-go-b">Me apunto</span>
          </Link>
        )}
      </section>

      <section className="gn-people">
        <h2>Tu grupo {partyLabel(sel, today).day.toLowerCase()}</h2>
        <ul>
          {members.map((m) => (
            <li key={m.profile_id}>
              <span className={`gn-av${m.venue_id ? ' goes' : ''}`}><Avatar name={m.name} photoUrl={m.photo_url} /></span>
              <span className="gn-t">
                <b>{m.me ? 'Tú' : m.name}</b>
                <small>{m.venue ? <>Va a <em>{m.venue}</em></> : m.vote ? `Ha votado ${m.vote}` : 'Sin decidir'}{!m.me && m.ig ? ` · @${m.ig}` : ''}</small>
              </span>
            </li>
          ))}
        </ul>
        {undecided.length > 1 && <p className="so-foot">{undecided.length} aún no han dicho nada. Pásales el enlace del grupo.</p>}
      </section>
    </div>
  );
}
