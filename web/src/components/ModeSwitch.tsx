'use client';

import { startTransition, useLayoutEffect, useOptimistic } from 'react';
import { setView } from '@/app/(app)/actions';
import { VIEW_LABEL, type View } from '@/lib/profile';
import { Icon } from './Icon';

/** Cada modo tiene su aspecto: Night oscuro, Business claro. */
export function applyMode(v: View) {
  const root = document.documentElement;
  root.setAttribute('data-mode', v);
  root.setAttribute('data-theme', v === 'night' ? 'dark' : 'light');
  document.querySelector('meta[name="theme-color"]:not([media])')?.setAttribute('content', v === 'night' ? '#0B0709' : '#F6F6F9');
}

/** Script que se ejecuta antes de pintar: sin parpadeo al cargar. */
export const modeScript = (v: View) =>
  `(function(){var r=document.documentElement;r.setAttribute('data-mode','${v}');r.setAttribute('data-theme','${v === 'night' ? 'dark' : 'light'}')})()`;

/** Mantiene el aspecto sincronizado con el modo al navegar dentro de la web. */
export function ModeTheme({ view }: { view: View }) {
  useLayoutEffect(() => {
    applyMode(view);
  }, [view]);
  return null;
}

/** Interruptor Night / Business de la cabecera. Cambia toda la web al instante y se guarda detrás. */
export function ModeSwitch({ view }: { view: View }) {
  const [v, setV] = useOptimistic(view);
  const next: View = v === 'night' ? 'business' : 'night';
  return (
    <button
      type="button"
      className={`modesw ${v}`}
      aria-label={`Modo ${VIEW_LABEL[v]}. Cambiar a ${VIEW_LABEL[next]}`}
      onClick={() => {
        navigator.vibrate?.(10);
        const go = () => {
          applyMode(next);
          startTransition(async () => {
            setV(next);
            const fd = new FormData();
            fd.set('view', next);
            await setView(fd);
          });
        };
        const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
        if (doc.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) doc.startViewTransition(go);
        else go();
      }}
    >
      <span className={v === 'night' ? 'on' : ''}><Icon name="moon" size={14} />Night</span>
      <span className={v === 'business' ? 'on' : ''}><Icon name="brief" size={14} />Business</span>
      <i aria-hidden />
    </button>
  );
}
