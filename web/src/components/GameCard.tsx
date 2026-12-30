'use client';

import { useState } from 'react';
import type { GamePair } from '@/lib/profile';
import { Icon } from './Icon';

/** Evento que abre «Enviarle el mío» con el resultado ya escrito. */
export const SEND_EVENT = 'vayro:send';

const verdict = (pct: number) =>
  pct >= 85 ? 'Peligrosamente compatibles.' : pct >= 65 ? 'Hay química. Mucha.' : pct >= 45 ? 'Lo justo para tener de qué hablar.' : 'Polos opuestos… y eso también engancha.';

/**
 * «¿Cuánto coincidimos?»: quien abre la tarjeta elige entre dos opciones y ve al momento
 * si coincide con el dueño. Pensado para romper el hielo sin tener que pensar qué decir.
 */
export function GameCard({ game, name, preview }: { game: GamePair[]; name: string; preview?: boolean }) {
  const [answers, setAnswers] = useState<(0 | 1)[]>([]);
  const [flash, setFlash] = useState<null | boolean>(null);
  const i = answers.length;
  const done = i >= game.length;
  const hits = answers.filter((a, k) => a === game[k]?.pick).length;
  const pct = game.length ? Math.round((hits / game.length) * 100) : 0;
  const who = name.split(' ')[0] || 'Él';

  if (!game.length) return null;

  const choose = (o: 0 | 1) => {
    if (flash !== null) return;
    const hit = o === game[i].pick;
    setFlash(hit);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(hit ? [12, 40, 12] : 8);
    window.setTimeout(() => {
      setAnswers((a) => [...a, o]);
      setFlash(null);
    }, 650);
  };

  const send = () =>
    window.dispatchEvent(
      new CustomEvent(SEND_EVENT, { detail: { message: `He hecho tu juego: coincidimos un ${pct} % (${hits}/${game.length}). ${pct >= 50 ? '¿Lo celebramos?' : 'Convénceme de lo contrario.'}` } }),
    );

  return (
    <div className="game" aria-live="polite">
      <div className="game-top">
        <span className="game-k"><Icon name="spark" /> ¿Cuánto coincidimos?</span>
        <span className="game-dots" aria-hidden>
          {game.map((g, k) => (
            <i key={k} className={k < i ? (answers[k] === g.pick ? 'hit' : 'miss') : k === i ? 'now' : ''} />
          ))}
        </span>
      </div>

      {!done ? (
        <div className="game-q" key={i}>
          <p className="game-n">{i + 1} de {game.length}</p>
          <div className="game-opts">
            {([0, 1] as const).map((o) => (
              <button
                key={o}
                type="button"
                className={`game-opt ${flash !== null ? (o === game[i].pick ? 'is-his' : '') : ''}`}
                onClick={() => choose(o)}
                disabled={flash !== null}
              >
                {o === 0 ? game[i].a : game[i].b}
              </button>
            ))}
            <span className="game-or" aria-hidden>o</span>
          </div>
          <p className={`game-flash ${flash === null ? '' : flash ? 'hit' : 'miss'}`}>
            {flash === null ? 'Elige sin pensarlo mucho.' : flash ? `¡${who} también!` : `${who} eligió la otra.`}
          </p>
        </div>
      ) : (
        <div className="game-end">
          <div className="game-ring" style={{ ['--p' as string]: pct }}>
            <b>{pct}<small>%</small></b>
          </div>
          <p className="game-verdict">{verdict(pct)}</p>
          <p className="small mute">Coincidís en {hits} de {game.length}.</p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
            {!preview && <button type="button" className="btn acc" onClick={send}><Icon name="send" />Mandarle el resultado</button>}
            <button type="button" className="btn ghost" onClick={() => setAnswers([])}>Repetir</button>
          </div>
        </div>
      )}
    </div>
  );
}
