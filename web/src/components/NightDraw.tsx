'use client';

import { useState } from 'react';
import { duoDare, matchCards, nightCard, nightKey, type NightCard } from '@/lib/night';
import { SEND_EVENT } from './GameCard';
import { Icon } from './Icon';

const VID = 'vayro-vid';

/** Id anónimo del navegador: así quien no tiene cuenta también tiene su carta, la misma toda la noche. */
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

export function CardFace({ c, label, back, small }: { c?: NightCard; label: string; back?: boolean; small?: boolean }) {
  return (
    <div className={`ncard ${back ? '' : 'up'} ${small ? 'sm' : ''} ${c ? `el-${c.el}` : ''}`}>
      <div className="ncard-in">
        <div className="ncard-back" aria-hidden><span>vayro</span></div>
        <div className="ncard-front">
          {c && (
            <>
              <span className="ncard-g">{c.glyph}</span>
              <b>{c.name}</b>
            </>
          )}
        </div>
      </div>
      <span className="ncard-l">{label}</span>
    </div>
  );
}

/**
 * «Carta de la noche» en el perfil público de Night. Quien lo abre roba su carta y la compara
 * con la del dueño: gemelas, mismo elemento o combinación, y siempre un reto para los dos.
 */
export function NightDraw({ ownerHandle, ownerName, viewerHandle, preview }: { ownerHandle: string; ownerName: string; viewerHandle: string | null; preview?: boolean }) {
  const [drawn, setDrawn] = useState<null | { mine: NightCard; theirs: NightCard; key: string }>(null);
  const who = ownerName.split(' ')[0] || 'su';

  const draw = () => {
    const key = nightKey();
    navigator.vibrate?.([10, 60, 20]);
    setDrawn({ mine: nightCard(viewerHandle ?? `v:${visitorId()}`, key), theirs: nightCard(ownerHandle, key), key });
  };

  const m = drawn && matchCards(drawn.mine, drawn.theirs);
  const send = () => {
    if (!drawn || !m) return;
    const msg = `Mi carta: ${drawn.mine.glyph} ${drawn.mine.name}. La tuya: ${drawn.theirs.glyph} ${drawn.theirs.name}. ${m.kind === 'twin' ? '¡Gemelas! Esto es una señal.' : m.kind === 'kin' ? 'Mismo elemento 👀' : 'Nos toca reto.'}`;
    window.dispatchEvent(new CustomEvent(SEND_EVENT, { detail: { message: msg.slice(0, 140) } }));
  };

  return (
    <div className="ndraw">
      <div className="ndraw-k"><Icon name="spark" /> Carta de la noche</div>
      <p className="ndraw-sub">{drawn ? m!.title : `Cada noche, cada persona tiene una carta. Roba la tuya y descubre si encaja con la de ${who}.`}</p>
      <div className="ndraw-cards">
        <CardFace c={drawn?.mine} back={!drawn} label="Tu carta" />
        <span className={`ndraw-x ${m ? m.kind : ''}`} aria-hidden>{m?.kind === 'twin' ? '=' : m?.kind === 'kin' ? '≈' : '+'}</span>
        <CardFace c={drawn?.theirs} back={!drawn} label={`La de ${who}`} />
      </div>
      {!drawn ? (
        <button type="button" className="btn acc wide" onClick={draw}><Icon name="spark" />Robar mi carta</button>
      ) : (
        <div className="ndraw-res" key={drawn.key}>
          <p>{m!.text}</p>
          <div className="ndraw-dare">
            <span>Reto para los dos</span>
            <b>{duoDare(drawn.mine, drawn.theirs, drawn.key)}</b>
          </div>
          {!preview && <button type="button" className="btn acc wide" onClick={send}><Icon name="send" />Enseñarle mi carta</button>}
        </div>
      )}
    </div>
  );
}
