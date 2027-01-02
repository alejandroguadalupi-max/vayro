'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useState, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { setLike, type LikeState } from '@/app/(app)/actions';
import { Avatar } from './Avatar';
import { Confirm } from './Confirm';

/**
 * "Me gusta" privado: la otra persona no lo sabe… hasta que también le gustas.
 * Entonces es mutuo y lo celebramos. No tiene nada que ver con el chat: es para saber si hay match.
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
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const first = name.split(' ')[0];

  const toggle = (sure = false) => {
    // Quitarlo cuando ya es mutuo: primero se confirma.
    if (s.mutual && !sure) return setAsking(true);
    setAsking(false);
    const on = !s.liked;
    const before = s;
    setS({ liked: on, mutual: false });
    if (on) navigator.vibrate?.(12);
    start(async () => {
      const r = await setLike(otherId, on);
      if (r.error) setS({ ...before, error: r.error });
      else {
        setS(r);
        if (before.mutual) router.refresh();
        if (r.mutual) {
          setBurst(true);
          navigator.vibrate?.([30, 60, 30, 60, 60]);
        }
      }
      onChange?.(r.error ? before : r);
    });
  };

  const ask = asking && (
    <Confirm
      title={`¿Quitar el me gusta a ${first}?`}
      text={`Dejaréis de ser mutuo. ${first} no recibe ningún aviso.`}
      action="Quitar me gusta"
      onOk={() => toggle(true)}
      onClose={() => setAsking(false)}
    />
  );

  if (variant === 'icon') {
    return (
      <>
        {ask}
        <button
          type="button"
          className={`likei ${s.mutual ? 'mutual' : s.liked ? 'on' : ''}`}
          onClick={() => toggle()}
          disabled={pending}
          aria-pressed={s.liked}
          aria-label={s.mutual ? `${first} y tú os gustáis. Quitar me gusta` : s.liked ? `Quitar me gusta a ${first}` : `Me gusta ${first}`}
          title={s.mutual ? 'Es mutuo' : s.liked ? 'Te gusta' : 'Me gusta'}
        >
          <Heart full={s.liked || s.mutual} />
          {s.mutual && <MatchMark className="likei-m" />}
        </button>
        {burst && <MatchBurst name={name} photo={photo} onClose={() => setBurst(false)} />}
      </>
    );
  }

  // Cuando ya es mutuo, basta una línea (y se puede quitar).
  if (s.mutual) {
    return (
      <>
        <p className="vs-crush like-mut">
          <MatchMark /> <span>Os gustáis. Solo lo sabéis vosotros.</span>
          <button type="button" className="like-undo" onClick={() => toggle()} disabled={pending}>Quitar</button>
        </p>
        {ask}
        {burst && <MatchBurst name={name} photo={photo} onClose={() => { setBurst(false); router.refresh(); }} />}
      </>
    );
  }

  return (
    <div className={`like ${s.liked ? 'on' : ''}`}>
      <button type="button" className="like-b" onClick={() => toggle()} disabled={pending} aria-pressed={s.liked}>
        <Heart full={s.liked} />
      </button>
      <div className="like-t">
        <b>{s.liked ? `Te gusta ${first}` : `¿Te gusta ${first}?`}</b>
        <small>{s.liked ? `${first} no lo sabe. Si tú también le gustas, os avisamos a los dos.` : 'Es secreto. Solo se entera si es mutuo.'}</small>
        {s.error && <small className="formerr" role="alert">{s.error}</small>}
      </div>
      {s.liked && <button type="button" className="like-undo" onClick={() => toggle()} disabled={pending}>Quitar</button>}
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

/** La marca de "es mutuo": dos anillos entrelazados, sin emojis. */
export function MatchMark({ className = '', size = 16 }: { className?: string; size?: number }) {
  const g = `mm${useId().replace(/:/g, '')}`;
  return (
    <svg className={`mm ${className}`} viewBox="0 0 24 16" width={size * 1.5} height={size} aria-label="Es mutuo" role="img">
      <defs>
        <linearGradient id={g} x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#ff5e8a" /><stop offset="1" stopColor="#a35bff" /></linearGradient>
      </defs>
      <circle cx="8.5" cy="8" r="5.6" fill="none" stroke={`url(#${g})`} strokeWidth="2" />
      <circle cx="15.5" cy="8" r="5.6" fill="none" stroke={`url(#${g})`} strokeWidth="2" />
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
      <span className="burst-card">
        <span className="burst-ring"><Avatar name={name} photoUrl={photo} size="lg" /></span>
        <MatchMark className="burst-m" />
        <b>Es mutuo</b>
        <span>A {name.split(' ')[0]} también le gustas. Solo lo sabéis vosotros dos.</span>
      </span>
    </button>,
    document.body,
  );
}
