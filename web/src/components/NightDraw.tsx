'use client';

import { useState } from 'react';
import { cardById, characterFor, duoDare, matchCards, RARITY_LABEL, TRIBE_LABEL, type NightCard } from '@/lib/night';
import { SEND_EVENT } from './GameCard';
import { Icon } from './Icon';

const VID = 'vayro-vid';

/** Id anónimo del navegador: quien no tiene cuenta también tiene su personaje, siempre el mismo en este móvil. */
function visitorId(): string {
  try {
    let v = localStorage.getItem(VID);
    if (!v) {
      v = crypto.randomUUID?.() ?? String(Math.random()).slice(2);
      localStorage.setItem(VID, v);
    }
    return v;
  } catch {
    return 'anon';
  }
}

export function CardFace({ c, label, back, small }: { c?: NightCard | null; label: string; back?: boolean; small?: boolean }) {
  return (
    <div className={`ncard ${back ? '' : 'up'} ${small ? 'sm' : ''} ${c ? `el-${c.tribe} r-${c.rarity}` : ''}`}>
      <div className="ncard-in">
        <div className="ncard-back" aria-hidden><span>vayro</span></div>
        <div className="ncard-front">
          {c && (
            <>
              <span className="ncard-r">{RARITY_LABEL[c.rarity]}</span>
              <span className="ncard-g">{c.glyph}</span>
              <b>{c.name}</b>
              <span className="ncard-t">{TRIBE_LABEL[c.tribe]}</span>
            </>
          )}
        </div>
      </div>
      {label && <span className="ncard-l">{label}</span>}
    </div>
  );
}

/**
 * Personajes en el perfil público de Night: se ve el del dueño y quien lo abre descubre el suyo.
 * Mismo personaje = algo muy raro (y se celebra); misma tribu = afines; si no, combinación.
 */
export function NightDraw({ ownerCardId, viewerCardId, ownerName, preview }: { ownerCardId: string; viewerCardId: string | null; ownerName: string; preview?: boolean }) {
  const theirs = cardById(ownerCardId);
  const [mine, setMine] = useState<NightCard | null>(null);
  const who = ownerName.split(' ')[0] || 'su';
  if (!theirs) return null;

  const reveal = () => {
    navigator.vibrate?.([10, 60, 20]);
    setMine((viewerCardId && cardById(viewerCardId)) || characterFor(`v:${visitorId()}`));
  };

  const m = mine && matchCards(mine, theirs);
  const send = () => {
    if (!mine || !m) return;
    const msg = `Soy ${mine.glyph} ${mine.name} y tú ${theirs.glyph} ${theirs.name}. ${m.kind === 'twin' ? '¡El mismo personaje! Esto es una señal.' : m.kind === 'kin' ? 'Misma tribu 👀' : 'Nos toca reto.'}`;
    window.dispatchEvent(new CustomEvent(SEND_EVENT, { detail: { message: msg.slice(0, 140) } }));
  };

  return (
    <div className={`ndraw ${m?.kind === 'twin' ? 'twin' : ''}`}>
      <div className="ndraw-k"><Icon name="spark" /> Personajes Vayro</div>
      <p className="ndraw-sub">{m ? m.title : `${who} es ${theirs.name}. «${theirs.vibe}» Descubre qué personaje eres tú y si encajáis.`}</p>
      <div className="ndraw-cards">
        <CardFace c={mine} back={!mine} label="Tú" />
        <span className={`ndraw-x ${m ? m.kind : ''}`} aria-hidden>{m?.kind === 'twin' ? '=' : m?.kind === 'kin' ? '≈' : '+'}</span>
        <CardFace c={theirs} label={who} />
      </div>
      {!mine ? (
        <button type="button" className="btn acc wide" onClick={reveal}><Icon name="spark" />Descubrir mi personaje</button>
      ) : (
        <div className="ndraw-res">
          <p>{m!.text}</p>
          <div className="ndraw-dare">
            <span>Reto para los dos</span>
            <b>{duoDare(mine, theirs)}</b>
          </div>
          {!preview && <button type="button" className="btn acc wide" onClick={send}><Icon name="send" />Intercambiar tarjetas</button>}
        </div>
      )}
    </div>
  );
}
