'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { MatchMark } from '@/components/LikeButton';
import { norm } from '@/lib/geo';

export type WhoPerson = { id?: string; name: string; photo: string | null; handle: string; ig?: string | null; st?: boolean };

const noop = () => () => {};

/** Lista completa de quién va a un sitio: como la lista de seguidores de Instagram. */
export function WhoList({
  venue, phrase, people, hidden, mates, likes, locked, onPerson, onClose,
}: {
  venue: string; phrase: string; people: WhoPerson[]; hidden: number; mates: Set<string>; likes: Record<string, boolean>;
  locked: boolean; onPerson: (p: WhoPerson) => void; onClose: () => void;
}) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | 'friends' | 'likes'>('all');

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const friends = people.filter((p) => p.id && mates.has(p.id));
  const liked = people.filter((p) => p.id && p.id in likes);
  const list = useMemo(() => {
    const base = tab === 'friends' ? friends : tab === 'likes' ? liked : people;
    const n = norm(q);
    return n ? base.filter((p) => norm(p.name).includes(n) || norm(p.ig ?? '').includes(n)) : base;
  }, [tab, friends, liked, people, q]);

  if (!mounted) return null;
  return createPortal(
    <div className="wl" role="dialog" aria-modal="true" aria-label={`Quién va a ${venue}`}>
      <header className="wl-h">
        <button type="button" className="icobtn" onClick={onClose} aria-label="Volver"><Icon name="back" /></button>
        <div><b>Quién va</b><small>{venue} · {phrase}</small></div>
      </header>

      {locked ? (
        <div className="wl-lock">
          <span><Icon name="lock" size={22} /></span>
          <b>Apúntate para ver quién va</b>
          <p>Solo quienes van a {venue} ven los nombres de los demás. Así nadie mira sin ir.</p>
        </div>
      ) : (
        <>
          <div className="wl-search">
            <Icon name="search" size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o Instagram" aria-label="Buscar" autoComplete="off" />
          </div>
          <div className="wl-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>Todos</button>
            {friends.length > 0 && <button type="button" role="tab" aria-selected={tab === 'friends'} className={tab === 'friends' ? 'on' : ''} onClick={() => setTab('friends')}>Amigos · {friends.length}</button>}
            {liked.length > 0 && <button type="button" role="tab" aria-selected={tab === 'likes'} className={tab === 'likes' ? 'on' : ''} onClick={() => setTab('likes')}>Te gustan · {liked.length}</button>}
          </div>
          <ul className="wl-list">
            {list.map((p, k) => (
              <li key={p.id ?? p.handle ?? k}>
                <button type="button" onClick={() => onPerson(p)}>
                  <span className={`wl-av${p.st ? ' st' : ''}`}><Avatar name={p.name} photoUrl={p.photo} /></span>
                  <span className="wl-t">
                    <b>{p.name}{p.id && likes[p.id] && <> <MatchMark size={11} /></>}</b>
                    <small>{p.ig ? `@${p.ig}` : p.id && mates.has(p.id) ? 'De tu grupo' : 'Sin Instagram'}</small>
                  </span>
                  {p.id && p.id in likes && !likes[p.id] && <span className="wl-liked" aria-label="Te gusta"><Icon name="heart" size={14} /></span>}
                  <Icon name="chev" size={16} />
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="wl-none">{q ? `Nadie con «${q}»` : 'Nadie por aquí todavía.'}</li>}
          </ul>
          {hidden > 0 && tab === 'all' && !q && (
            <p className="wl-priv"><Icon name="lock" size={13} /> Y {hidden} {hidden === 1 ? 'persona más que va' : 'personas más que van'} en privado.</p>
          )}
        </>
      )}
    </div>,
    document.body,
  );
}
