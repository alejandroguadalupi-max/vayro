'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { CHALLENGE_LABEL, CHALLENGES, DECK, EL_LABEL, hash } from '@/lib/night';
import { CardFace } from './NightDraw';
import { Icon } from './Icon';

type Progress = { pts: number; done: number[] };

const LEVELS: [number, string][] = [[0, 'Calentando'], [30, 'Con soltura'], [70, 'Imparable'], [130, 'Leyenda de la noche']];
const levelOf = (pts: number) => LEVELS.filter(([p]) => pts >= p).pop()![1];
const nextLevel = (pts: number) => LEVELS.find(([p]) => p > pts);

const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Progreso de retos de esta noche, guardado solo en este móvil. */
function useProgress(key: string) {
  const sk = `vayro-retos-${key}`;
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(sk) ?? '';
      } catch {
        return '';
      }
    },
    () => '',
  );
  let p: Progress = { pts: 0, done: [] };
  try {
    if (raw) p = JSON.parse(raw) as Progress;
  } catch {}
  const save = (next: Progress) => {
    try {
      localStorage.setItem(sk, JSON.stringify(next));
    } catch {}
    listeners.forEach((l) => l());
  };
  return [p, save] as const;
}

/** Night en Inicio: tu carta de esta noche y retos para lanzarte. */
export function NightKit({ handle, cardId, nightKey, hasGame }: { handle: string; cardId: string; nightKey: string; hasGame: boolean }) {
  const card = DECK.find((c) => c.id === cardId) ?? DECK[0];
  const [p, save] = useProgress(nightKey);
  const [i, setI] = useState(() => hash(`${handle}|${nightKey}`) % CHALLENGES.length);
  const [pop, setPop] = useState(0);
  const ch = CHALLENGES[i % CHALLENGES.length];
  const isDone = p.done.includes(i % CHALLENGES.length);
  const nl = nextLevel(p.pts);

  const next = () => {
    navigator.vibrate?.(8);
    // Salta a uno que no hayas hecho aún, si queda alguno.
    for (let k = 1; k <= CHALLENGES.length; k++) {
      const j = (i + k) % CHALLENGES.length;
      if (!p.done.includes(j) || k === CHALLENGES.length) return setI(j);
    }
  };
  const done = () => {
    if (isDone) return;
    navigator.vibrate?.([15, 40, 15]);
    save({ pts: p.pts + ch.pts, done: [...p.done, i % CHALLENGES.length] });
    setPop((x) => x + 1);
  };

  return (
    <div className="nightkit">
      <div className="nk-card">
        <CardFace c={card} label="" small />
        <div>
          <span className="mh-k"><Icon name="moon" /> Tu carta de esta noche</span>
          <p className="nk-cardname">{card.glyph} {card.name} <small>· {EL_LABEL[card.el]}</small></p>
          <p className="nk-sub">Busca a alguien con tu misma carta: si la encontráis, os toca reto doble. Quien abra tu tarjeta roba la suya, aunque no tenga Vayro.</p>
        </div>
      </div>

      <div className="nk-ch" key={i}>
        <div className="row between" style={{ flexWrap: 'nowrap' }}>
          <span className={`nk-tag ${ch.k}`}>{CHALLENGE_LABEL[ch.k]} · +{ch.pts}</span>
          <button type="button" className="icobtn" aria-label="Otro reto" onClick={next}><Icon name="play" /></button>
        </div>
        <p className="nk-line">{ch.text}</p>
        {ch.k === 'juego' && !hasGame && ch.text.includes('Cuánto') && (
          <p className="nk-sub">Aún no tienes juego: <Link href="/editor">créalo en un minuto</Link>.</p>
        )}
        <div className="row" style={{ marginTop: 12 }}>
          <button type="button" className={`btn sm ${isDone ? 'ghost' : 'acc'}`} onClick={done} disabled={isDone}>
            <Icon name="check" />{isDone ? 'Hecho' : '¡Lo hice!'}
          </button>
          <button type="button" className="btn sm ghost" onClick={next}>Otro reto</button>
        </div>
      </div>

      <div className="nk-score">
        <span className="nk-pts" key={pop}>{p.pts}<small> pts</small></span>
        <span className="nk-lvl">
          <b>{levelOf(p.pts)}</b>
          <span>{p.done.length} {p.done.length === 1 ? 'reto' : 'retos'} esta noche{nl ? ` · ${nl[0] - p.pts} para «${nl[1]}»` : ''}</span>
        </span>
        <span className="nk-bar" aria-hidden><i style={{ width: `${nl ? Math.min(100, (p.pts / nl[0]) * 100) : 100}%` }} /></span>
      </div>
    </div>
  );
}
