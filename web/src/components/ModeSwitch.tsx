'use client';

import Link from 'next/link';
import { startTransition, useOptimistic } from 'react';
import { setView } from '@/app/(app)/actions';
import { VIEW_HINT, VIEW_LABEL, VIEWS, type View } from '@/lib/profile';
import { Icon } from './Icon';

/** Tarjeta del modo activo. El cambio de modo se ve al instante y se guarda en segundo plano. */
export function ModeSwitch({ view, reason }: { view: View; reason: string }) {
  const [v, setV] = useOptimistic(view);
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
    <div className={`modehero ${v}`}>
      <div className="mh-glow" aria-hidden />
      <div className="mh-top">
        <span className="mh-k"><Icon name={v === 'night' ? 'moon' : 'brief'} /> Si alguien toca tu funda ahora, verá</span>
        <div className="big">{VIEW_LABEL[v]}</div>
        <p className="mh-hint">{v === view ? reason : VIEW_HINT[v]}</p>
      </div>
      <div className="mh-bar">
        <div className="mh-seg" role="group" aria-label="Cambiar modo" data-on={v}>
          <i aria-hidden />
          {VIEWS.map((x) => (
            <button key={x} type="button" className={x === v ? 'on' : ''} aria-pressed={x === v} onClick={() => pick(x)}>
              <Icon name={x === 'night' ? 'moon' : 'brief'} />
              {VIEW_LABEL[x]}
            </button>
          ))}
        </div>
        <Link className="mh-prog" href="/modos"><Icon name="clock" />Programar</Link>
      </div>
    </div>
  );
}
