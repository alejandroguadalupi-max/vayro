'use client';

import Link from 'next/link';
import { useState } from 'react';
import { OPENERS } from '@/lib/phrases';
import { Icon } from './Icon';

/** Chuleta para Night: una frase para arrancar y los pasos para que el juego hable por ti. */
export function NightKit({ hasGame }: { hasGame: boolean }) {
  const [i, setI] = useState(0);
  const [copied, setCopied] = useState(false);
  const line = OPENERS[i % OPENERS.length];
  return (
    <div className="nightkit">
      <div className="row between" style={{ flexWrap: 'nowrap' }}>
        <span className="mh-k"><Icon name="spark" /> Chuleta para esta noche</span>
        <button type="button" className="icobtn" aria-label="Otra frase" onClick={() => { setI((x) => x + 1); setCopied(false); }}><Icon name="play" /></button>
      </div>
      <p className="nk-line" key={i}>“{line}”</p>
      <ol className="nk-steps">
        <li>Acerca tu funda a su móvil o enséñale <Link href="/qr">tu QR</Link>.</li>
        <li>{hasGame ? 'Dile que haga tu juego: ve al instante cuánto coincidís.' : <>Crea tu juego <Link href="/editor">«¿Cuánto coincidimos?»</Link>: le da algo con lo que jugar contigo.</>}</li>
        <li>Si te manda el resultado, te llega aquí. Tú solo tienes que seguir la conversación.</li>
      </ol>
      <button
        type="button"
        className="btn sm ghost"
        onClick={() => navigator.clipboard?.writeText(line).then(() => setCopied(true), () => undefined)}
      >
        <Icon name={copied ? 'check' : 'copy'} />{copied ? 'Copiada' : 'Copiar frase'}
      </button>
    </div>
  );
}
