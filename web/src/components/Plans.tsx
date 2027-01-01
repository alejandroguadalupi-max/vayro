'use client';

import Link from 'next/link';
import { useMemo, useState, useTransition } from 'react';
import { clearPlan, savePlan } from '@/app/(app)/panel/actions';
import { addDays, nightChip, nightPhrase, placeKey } from '@/lib/plans';
import { Avatar } from './Avatar';
import { Icon } from './Icon';

export type MyPlan = { night: string; place: string };
export type FriendPlan = { id: string; handle: string; name: string; photo: string | null; night: string; place: string; key: string };
export type PopularPlan = { night: string; place: string; key: string; people: number };

type Group = { key: string; place: string; friends: FriendPlan[]; others: number };

const first = (n: string) => n.split(' ')[0];
function names(fs: FriendPlan[]): string {
  const n = fs.map((f) => first(f.name));
  if (n.length <= 2) return n.join(' y ');
  return `${n.slice(0, 2).join(', ')} y ${n.length - 2} más`;
}

/** "¿Dónde salís?": cada uno apunta su fiesta por noche; lo ven sus amigos de la Liga. */
export function Plans({
  today, start, mine, friends, popular, hasLeague, ready,
}: {
  today: string; start: string; mine: MyPlan[]; friends: FriendPlan[]; popular: PopularPlan[]; hasLeague: boolean; ready: boolean;
}) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)), [today]);
  const [sel, setSel] = useState(days.includes(start) ? start : today);
  const [plans, setPlans] = useState<Record<string, string>>(() => Object.fromEntries(mine.map((p) => [p.night, p.place])));
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [pending, start_] = useTransition();

  const my = plans[sel];
  const myKey = my ? placeKey(my) : '';

  // Fiestas de esa noche: primero donde van amigos, luego lo que suena en Vayro.
  const groups = useMemo<Group[]>(() => {
    const m = new Map<string, Group>();
    for (const f of friends.filter((x) => x.night === sel)) {
      const g = m.get(f.key) ?? { key: f.key, place: f.place, friends: [], others: 0 };
      g.friends.push(f);
      m.set(f.key, g);
    }
    for (const p of popular.filter((x) => x.night === sel)) {
      const g = m.get(p.key) ?? { key: p.key, place: p.place, friends: [], others: 0 };
      g.others = Math.max(0, p.people - g.friends.length - (p.key === placeKey(mine.find((x) => x.night === sel)?.place ?? '') ? 1 : 0));
      m.set(p.key, g);
    }
    return [...m.values()].sort((a, b) => b.friends.length - a.friends.length || b.others - a.others);
  }, [friends, popular, sel, mine]);

  const suggestions = useMemo(() => [...new Set([...friends.map((f) => f.place), ...popular.map((p) => p.place)])].slice(0, 12), [friends, popular]);
  const countFor = (d: string) => new Set(friends.filter((f) => f.night === d).map((f) => f.id)).size;

  function go(place: string) {
    const night = sel;
    const clean = place.trim().replace(/\s+/g, ' ');
    if (clean.length < 2) { setErr('Escribe a qué fiesta o sitio vas.'); return; }
    setErr('');
    const before = plans[night];
    setPlans((p) => ({ ...p, [night]: clean }));
    setEditing(false);
    setText('');
    start_(async () => {
      const r = await savePlan(night, clean);
      if (!r.ok) {
        setErr(r.error);
        setPlans((p) => { const n = { ...p }; if (before) n[night] = before; else delete n[night]; return n; });
      }
    });
  }

  function drop() {
    const night = sel;
    const before = plans[night];
    setPlans((p) => { const n = { ...p }; delete n[night]; return n; });
    start_(async () => {
      const r = await clearPlan(night);
      if (!r.ok) { setErr(r.error); setPlans((p) => ({ ...p, [night]: before })); }
    });
  }

  const phrase = nightPhrase(sel, today);
  const showForm = !my || editing;

  return (
    <section className="plans" id="planes">
      <div className="plhead">
        <div>
          <h2>¿Dónde salís?</h2>
          <small>{hasLeague ? 'Tu plan solo lo ven tus amigos de la Liga' : 'Apunta tu fiesta y mira a dónde va la gente'}</small>
        </div>
        <Icon name="pin" />
      </div>

      <div className="pldays" role="tablist">
        {days.map((d) => {
          const n = countFor(d);
          return (
            <button key={d} type="button" role="tab" aria-selected={d === sel} className={`plday${d === sel ? ' on' : ''}${plans[d] ? ' mine' : ''}`} onClick={() => { setSel(d); setEditing(false); setErr(''); }}>
              {nightChip(d, today)}
              {n > 0 && <i>{n}</i>}
            </button>
          );
        })}
      </div>

      {my && !editing && (
        <div className="plmine">
          <span className="plmine-ic">🎉</span>
          <span className="plmine-t"><small>Tú {phrase}</small><b>{my}</b></span>
          <button type="button" className="plbtn" onClick={() => { setEditing(true); setText(my); }}>Cambiar</button>
          <button type="button" className="plx" aria-label="Quitar mi plan" onClick={drop} disabled={pending}><Icon name="close" size={16} /></button>
        </div>
      )}

      {showForm && (
        <form className="plform" onSubmit={(e) => { e.preventDefault(); go(text); }}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`¿A qué fiesta vas ${phrase}?`}
            maxLength={60}
            list="pl-sug"
            enterKeyHint="done"
            aria-label="Fiesta o sitio"
          />
          <datalist id="pl-sug">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
          <button className="btn acc" disabled={pending || text.trim().length < 2}>{my ? 'Guardar' : 'Apuntarme'}</button>
          {editing && <button type="button" className="plbtn" onClick={() => setEditing(false)}>Cancelar</button>}
        </form>
      )}
      {err && <p className="plerr">{err}</p>}
      {!ready && !err && <p className="plerr soft">Falta un paso en la base de datos para activar los planes.</p>}

      {groups.length > 0 ? (
        <ul className="plgroups">
          {groups.map((g) => {
            const me = g.key === myKey;
            return (
              <li key={g.key} className={me ? 'me' : ''}>
                <div className="plg-faces">
                  {g.friends.slice(0, 3).map((f) => <Avatar key={f.id} name={f.name} photoUrl={f.photo} />)}
                  {g.friends.length === 0 && <span className="plg-fire">🔥</span>}
                </div>
                <div className="plg-t">
                  <b>{g.place}</b>
                  <small>
                    {g.friends.length > 0 && names(g.friends)}
                    {g.friends.length > 0 && g.others > 0 && ' · '}
                    {g.others > 0 && `${g.others} ${g.others === 1 ? 'persona' : 'personas'} más de Vayro`}
                    {me && ' · tú también'}
                  </small>
                </div>
                {!me && <button type="button" className="plbtn go" onClick={() => go(g.place)} disabled={pending}>Me apunto</button>}
                {me && <span className="plg-ok"><Icon name="check" size={16} /></span>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="plempty">
          {hasLeague
            ? `Ninguno de tus amigos ha dicho aún dónde sale ${phrase}. Apúntate y les llega a los que vayan al mismo sitio.`
            : <>Para ver a dónde van tus amigos, <Link href="/liga">cread una liga</Link>: solo la gente de tus ligas ve tu plan.</>}
        </p>
      )}
    </section>
  );
}
