'use client';

import { useSyncExternalStore } from 'react';
import { Icon } from './Icon';

export type Theme = 'system' | 'light' | 'dark';
const KEY = 'vayro-theme';
const listeners = new Set<() => void>();

function read(): Theme {
  try {
    const t = localStorage.getItem(KEY);
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch {
    return 'system';
  }
}

function apply(t: Theme) {
  try {
    if (t === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, t);
  } catch {}
  const root = document.documentElement;
  const go = () => {
    if (t === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', t);
    listeners.forEach((l) => l());
  };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (doc.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) doc.startViewTransition(go);
  else go();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useTheme() {
  return useSyncExternalStore(subscribe, read, () => 'system' as Theme);
}

const isDark = (t: Theme) => t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

/** Interruptor de la cabecera: sol / luna con una bola que se desliza. La posición la pone el CSS según el tema real. */
export function ThemeToggle() {
  return (
    <button
      type="button"
      className="themesw"
      aria-label="Cambiar entre modo claro y oscuro"
      onClick={() => apply(isDark(read()) ? 'light' : 'dark')}
    >
      <Icon name="sun" size={14} />
      <Icon name="moon" size={14} />
      <i aria-hidden />
    </button>
  );
}

/** Selector completo para Ajustes. */
export function ThemePicker() {
  const t = useTheme();
  const opts: [Theme, string, 'sun' | 'moon' | 'spark'][] = [['light', 'Claro', 'sun'], ['dark', 'Oscuro', 'moon'], ['system', 'Automático', 'spark']];
  return (
    <div className="themerow" role="radiogroup" aria-label="Tema">
      {opts.map(([v, n, ic]) => (
        <button key={v} type="button" role="radio" aria-checked={t === v} className={t === v ? 'on' : ''} onClick={() => apply(v)}>
          <Icon name={ic} />
          {n}
        </button>
      ))}
    </div>
  );
}

/** Se ejecuta antes de pintar para que no haya parpadeo de tema. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem('${KEY}');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}catch(e){}`;
