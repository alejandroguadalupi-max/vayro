'use client';

import { startTransition, useOptimistic, useRef } from 'react';
import { setView } from '@/app/(app)/actions';
import { VIEW_LABEL, VIEWS, type View } from '@/lib/profile';
import { Icon } from './Icon';

/** Slider del modo activo: se toca o se desliza. El cambio se ve al instante y se guarda detrás. */
export function ModeSwitch({ view }: { view: View }) {
  const [v, setV] = useOptimistic(view);
  const startX = useRef<number | null>(null);
  const pick = (next: View) => {
    if (next === v) return;
    navigator.vibrate?.(10);
    startTransition(async () => {
      setV(next);
      const fd = new FormData();
      fd.set('view', next);
      await setView(fd);
    });
  };
  return (
    <div
      className={`mslide ${v}`}
      role="radiogroup"
      aria-label="Modo activo: lo que ve quien toca tu funda"
      onPointerDown={(e) => (startX.current = e.clientX)}
      onPointerUp={(e) => {
        const dx = startX.current === null ? 0 : e.clientX - startX.current;
        startX.current = null;
        if (dx > 30) pick('business');
        else if (dx < -30) pick('night');
      }}
    >
      <i className="ms-knob" aria-hidden />
      {VIEWS.map((x) => (
        <button key={x} type="button" role="radio" aria-checked={x === v} className={x === v ? 'on' : ''} onClick={() => pick(x)}>
          <Icon name={x === 'night' ? 'moon' : 'brief'} />
          <span>
            <b>{VIEW_LABEL[x]}</b>
            <small>{x === v ? 'Activo ahora' : x === 'night' ? 'Para salir' : 'Para trabajar'}</small>
          </span>
        </button>
      ))}
    </div>
  );
}
