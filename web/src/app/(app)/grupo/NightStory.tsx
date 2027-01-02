'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { savePhoto } from '@/lib/save-photo';
import { groupFeed, type Post } from './actions';

export type Shot = { id: string; url: string; name: string; avatar: string | null; at: string; moment: boolean; video: boolean };

export const toShots = (posts: Post[]): Shot[] =>
  posts.filter((p) => p.photo).map((p) => ({ id: p.id, url: p.photo!, name: p.name, avatar: p.avatar, at: p.at, moment: p.moment, video: !!p.video }));

/** Resumen de la noche: todas las fotos y vídeos, uno tras otro, como historias de Instagram. */
export function NightStory({ title, shots, tz, onClose }: { title: string; shots: Shot[]; tz: string; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [dur, setDur] = useState<Record<string, number>>({});
  const vid = useRef<HTMLVideoElement>(null);
  const touch = useRef<{ x: number; y: number; t: number } | null>(null);
  const down = useRef(0);
  const shot = shots[i];

  const next = useCallback(() => setI((k) => (k + 1 < shots.length ? k + 1 : (onClose(), k))), [shots.length, onClose]);
  const prev = useCallback(() => setI((k) => Math.max(0, k - 1)), []);

  useEffect(() => {
    const o = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', key);
    return () => {
      document.body.style.overflow = o;
      window.removeEventListener('keydown', key);
    };
  }, [next, prev, onClose]);

  // Mantener pulsado también pausa el vídeo.
  useEffect(() => {
    const v = vid.current;
    if (!v) return;
    if (hold) v.pause();
    else v.play().catch(() => undefined);
  }, [hold, i]);

  if (!shot || typeof document === 'undefined') return null;
  const time = new Date(shot.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: tz });

  return createPortal(
    <div className="ns" role="dialog" aria-modal="true" aria-label={`Resumen de la noche · ${title}`}>
      <div className="ns-bars">
        {shots.map((s, k) => (
          <span key={s.id}><i className={k < i ? 'done' : k === i ? 'run' : ''} style={k === i ? { animationPlayState: hold || (s.video && !dur[s.id]) ? 'paused' : 'running', ...(s.video && dur[s.id] ? { animationDuration: `${dur[s.id]}s` } : {}) } : undefined} onAnimationEnd={k === i ? next : undefined} key={k === i ? `run-${i}` : undefined} /></span>
        ))}
      </div>
      <header className="ns-h">
        <Avatar name={shot.name} photoUrl={shot.avatar} />
        <span><b>{shot.name}</b><small>{shot.moment ? 'Foto de grupo · ' : shot.video ? 'Vídeo · ' : ''}{time} · {title}</small></span>
        <button type="button" onClick={onClose} aria-label="Cerrar"><Icon name="close" size={22} /></button>
      </header>
      <div
        className="ns-img"
        onPointerDown={() => { down.current = Date.now(); setHold(true); }}
        onPointerUp={() => setHold(false)}
        onPointerLeave={() => setHold(false)}
        onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() }; }}
        onTouchEnd={(e) => {
          const s = touch.current;
          touch.current = null;
          if (!s) return;
          const dx = e.changedTouches[0].clientX - s.x;
          const dy = e.changedTouches[0].clientY - s.y;
          if (dy > 90 && Math.abs(dy) > Math.abs(dx)) onClose();
          else if (Math.abs(dx) > 50) (dx < 0 ? next : prev)();
        }}
        onClick={(e) => {
          // Mantener pulsado pausa; al soltar no se pasa de foto.
          if (touch.current || Date.now() - down.current > 350) return;
          const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
          if (e.clientX - r.left < r.width / 3) prev();
          else next();
        }}
      >
        {shot.video ? (
          <video
            key={shot.id}
            ref={vid}
            src={shot.url}
            autoPlay
            playsInline
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              setDur((m) => ({ ...m, [shot.id]: Number.isFinite(d) && d > 0 ? Math.min(d, 60) : 15 }));
            }}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shot.url} alt={`Foto de ${shot.name}`} draggable={false} />
        )}
      </div>
      <footer className="ns-f">
        <span>{i + 1} de {shots.length}</span>
        <button type="button" onClick={async () => { setHold(true); const ok = await savePhoto(shot.url, 'vayro', shot.video); setSaved(ok ? shot.id : null); setHold(false); }}>
          <Icon name={saved === shot.id ? 'check' : 'dl'} size={17} />{saved === shot.id ? 'Guardada' : 'Guardar'}
        </button>
      </footer>
    </div>,
    document.body,
  );
}

export type Summary = { night: string; label: string; cover: string | null; coverVideo?: boolean; photos: number; people: number };

/** Los resúmenes de las últimas noches: una destacada por noche con todas sus fotos y vídeos, y la fecha debajo. */
export function Summaries({ league, items, tz }: { league: string; items: Summary[]; tz: string }) {
  const [open, setOpen] = useState<{ title: string; shots: Shot[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  if (!items.length) return null;
  return (
    <section className="sm" aria-label="Resumen de la noche">
      <p className="sm-k">Resúmenes de las noches</p>
      <ul>
        {items.map((m) => (
          <li key={m.night}>
            <button
              type="button"
              disabled={busy === m.night}
              onClick={async () => {
                setBusy(m.night);
                const posts = await groupFeed(league, m.night, null);
                setBusy(null);
                const shots = toShots(posts ?? []);
                if (shots.length) setOpen({ title: m.label, shots });
              }}
            >
              <span className="sm-ring">
                {m.cover && m.coverVideo ? <video src={m.cover} muted playsInline preload="metadata" /> : m.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.cover} alt="" />
                ) : <span className="sm-ph"><Icon name="image" size={20} /></span>}
              </span>
              <b>{m.label}</b>
            </button>
          </li>
        ))}
      </ul>
      {open && <NightStory title={open.title} shots={open.shots} tz={tz} onClose={() => setOpen(null)} />}
    </section>
  );
}
