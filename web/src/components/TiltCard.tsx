'use client';

import { useRef, type CSSProperties, type ReactNode } from 'react';

/** Tarjeta con inclinación 3D y brillo holográfico que sigue al dedo o al ratón. */
export function TiltCard({ className, label, children, style, data }: { className: string; label?: string; children: ReactNode; style?: CSSProperties; data?: Record<string, string> }) {
  const ref = useRef<HTMLElement>(null);
  const move = (x: number, y: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (x - r.left) / r.width));
    const py = Math.min(1, Math.max(0, (y - r.top) / r.height));
    el.style.setProperty('--rx', `${(0.5 - py) * 10}deg`);
    el.style.setProperty('--ry', `${(px - 0.5) * 12}deg`);
    el.style.setProperty('--mx', `${px * 100}%`);
    el.style.setProperty('--my', `${py * 100}%`);
  };
  const reset = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };
  return (
    <article
      ref={ref}
      className={`tilt ${className}`}
      aria-label={label}
      style={style}
      {...Object.fromEntries(Object.entries(data ?? {}).map(([k, v]) => [`data-${k}`, v]))}
      onPointerMove={(e) => move(e.clientX, e.clientY)}
      onPointerLeave={reset}
      onPointerCancel={reset}
    >
      <span className="holo" aria-hidden />
      {children}
    </article>
  );
}
