'use client';

import { useEffect, useState, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { setLike, type LikeState } from '@/app/(app)/actions';
import { Avatar } from './Avatar';

/**
 * ❤️ privado: la otra persona no sabe que le has dado ❤️… hasta que te lo da ella también.
 * Entonces "os gustáis" y lo celebramos. No tiene nada que ver con el chat: es para saber si hay match.
 */
export function LikeButton({
  otherId, name, photo = null, initial, variant = 'big', onChange,
}: {
  otherId: string;
  name: string;
  photo?: string | null;
  initial: { liked: boolean; mutual: boolean };
  variant?: 'big' | 'icon';
  onChange?: (s: LikeState) => void;
}) {
  const [s, setS] = useState<LikeState>(initial);
  const [burst, setBurst] = useState(false);
  const [pending, start] = useTransition();
  const first = name.split(' ')[0];

  const toggle = () => {
    if (s.mutual) return;
    const on = !s.liked;
    const before = s;
    setS({ liked: on, mutual: false });
    if (on) navigator.vibrate?.(12);
    start(async () => {
      const r = await setLike(otherId, on);
      if (r.error) setS({ ...before, error: r.error });
      else {
        setS(r);
        if (r.mutual) {
          setBurst(true);
          navigator.vibrate?.([30, 60, 30, 60, 60]);
        }
      }
      onChange?.(r.error ? before : r);
    });
  };

  if (variant === 'icon') {
    return (
      <>
        <button
          type="button"
          className={`likei ${s.mutual ? 'mutual' : s.liked ? 'on' : ''}`}
          onClick={toggle}
          disabled={pending}
          aria-pressed={s.liked}
          aria-label={s.mutual ? `Tú y ${first} os gustáis` : s.liked ? `Quitar ❤️ a ${first}` : `Dar ❤️ a ${first}`}
          title={s.mutual ? 'Os gustáis' : s.liked ? 'Le has dado ❤️' : 'Dar ❤️'}
        >
          <Heart full={s.liked || s.mutual} />
          {s.mutual && <i aria-hidden>💘</i>}
        </button>
        {burst && <MatchBurst name={name} photo={photo} onClose={() => setBurst(false)} />}
      </>
    );
  }

  return (
    <div className={`like ${s.mutual ? 'mutual' : s.liked ? 'on' : ''}`}>
      <button type="button" className="like-b" onClick={toggle} disabled={pending || s.mutual} aria-pressed={s.liked}>
        <Heart full={s.liked || s.mutual} />
      </button>
      <div className="like-t">
        <b>{s.mutual ? `Tú y ${first} os gustáis 💘` : s.liked ? `Le has dado ❤️ a ${first}` : `¿Te gusta ${first}?`}</b>
        <small>
          {s.mutual
            ? 'Ya sabéis que hay match. ¿A qué esperáis para hablar?'
            : s.liked
              ? `${first} no lo sabe. Si también te da ❤️, os avisamos a los dos.`
              : `Es secreto: solo se entera si también te da ❤️.`}
        </small>
        {s.error && <small className="formerr" role="alert">{s.error}</small>}
      </div>
      {s.liked && !s.mutual && <button type="button" className="like-undo" onClick={toggle} disabled={pending}>Quitar</button>}
      {burst && <MatchBurst name={name} photo={photo} onClose={() => setBurst(false)} />}
    </div>
  );
}

function Heart({ full }: { full: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden fill={full ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M12 20.5s-7.5-4.6-9-9.3C1.9 7.6 4.3 4.5 7.6 4.5c2 0 3.4 1.1 4.4 2.6 1-1.5 2.4-2.6 4.4-2.6 3.3 0 5.7 3.1 4.6 6.7-1.5 4.7-9 9.3-9 9.3z" />
    </svg>
  );
}

/** La celebración de "os gustáis". */
export function MatchBurst({ name, photo, onClose }: { name: string; photo: string | null; onClose: () => void }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    const t = window.setTimeout(onClose, 4200);
    return () => window.clearTimeout(t);
  }, [onClose]);
  if (!mounted) return null;
  return createPortal(
    <button type="button" className="burst" onClick={onClose} aria-label="Cerrar">
      <span className="burst-hearts" aria-hidden>
        {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.18}s` }}>{i % 3 ? '❤️' : '💘'}</i>)}
      </span>
      <span className="burst-card">
        <Avatar name={name} photoUrl={photo} size="lg" />
        <b>Os gustáis</b>
        <span>Tú y {name.split(' ')[0]} os habéis dado ❤️. Hay match.</span>
      </span>
    </button>,
    document.body,
  );
}
