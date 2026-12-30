'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';

/** Carrusel de tarjetas: se desliza con el dedo (scroll-snap nativo), con flechas o con el teclado. */
export function Deck({ count, children }: { count: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const go = (n: number) => {
    const el = ref.current;
    if (!el) return;
    const k = Math.max(0, Math.min(count - 1, n));
    el.scrollTo({ left: k * el.clientWidth, behavior: 'smooth' });
  };

  return (
    <div className="deck">
      <div
        className="deck-track"
        ref={ref}
        tabIndex={0}
        aria-roledescription="carrusel"
        aria-label={`Tarjeta ${i + 1} de ${count}`}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(i + 1);
          if (e.key === 'ArrowLeft') go(i - 1);
        }}
      >
        {Array.isArray(children) ? children.map((ch, k) => <div className="deck-slide" key={k}>{ch}</div>) : <div className="deck-slide">{children}</div>}
      </div>
      {count > 1 && (
        <div className="deck-nav">
          <button type="button" className="icobtn" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Anterior"><Icon name="back" /></button>
          <span className="small mute">{i + 1} / {count}</span>
          <button type="button" className="icobtn" onClick={() => go(i + 1)} disabled={i >= count - 1} aria-label="Siguiente"><Icon name="chev" /></button>
        </div>
      )}
    </div>
  );
}
