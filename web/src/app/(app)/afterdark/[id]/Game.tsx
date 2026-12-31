'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { isLive, RARITY_LABEL, type AdCard, type AdState } from '@/lib/afterdark';
import { gameAct, gameState, inviteToPlay } from '../actions';
import { openChat } from '../../chats/actions';
import { MemoryForm } from '../../recuerdos/MemoryForm';
import { reportError } from '../../../report';

export function AdCardView({ card, flipped, delay = 0, label }: { card: AdCard | null; flipped: boolean; delay?: number; label?: string }) {
  return (
    <div className={`adc ${flipped ? 'up' : ''} ${card ? `fam-${card.family} rar-${card.rarity}` : ''}`} style={{ ['--d' as string]: `${delay}ms` }}>
      <div className="adc-in">
        <div className="adc-back" aria-hidden>
          <span className="adc-crest">AD</span>
          <span className="adc-word">AFTER DARK</span>
        </div>
        <div className="adc-front">
          {card && (
            <>
              <span className="adc-fam">{card.family_name}</span>
              <span className="adc-glyph" aria-hidden>{card.glyph}</span>
              <b className="adc-name">{card.name}</b>
              <span className="adc-sub">{card.subtitle}</span>
              {card.rarity !== 'normal' && <span className="adc-rar">{RARITY_LABEL[card.rarity]}</span>}
            </>
          )}
        </div>
      </div>
      {label && <span className="adc-label">{label}</span>}
    </div>
  );
}

export function Game({ initial }: { initial: AdState }) {
  const [s, setS] = useState(initial);
  const [pending, start] = useTransition();
  // Fases de la revelación: las cartas giran y después aparece el resultado.
  const [stage, setStage] = useState<'hidden' | 'flip' | 'result'>(initial.status === 'revealed' || initial.status === 'done' ? 'result' : 'hidden');
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const me = s.players.find((p) => p.id === s.me)!;
  const other = s.players.find((p) => p.id !== s.me)!;
  const otherFirst = other.name.split(' ')[0];

  useEffect(() => {
    if (!isLive(s.status)) return;
    const t = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      const n = await gameState(s.id).catch(() => null);
      if (n) setS(n);
    }, 1500);
    return () => window.clearInterval(t);
  }, [s.id, s.status]);

  // Revelación: las cartas giran y, al terminar el giro, aparece el resultado.
  // Se decide por el estado (no por el anterior), así nunca se queda a medias.
  const shown = s.status === 'revealed' || s.status === 'done';
  useEffect(() => {
    if (!shown || stage === 'result') return;
    if (stage === 'hidden') {
      navigator.vibrate?.(s.match ? [40, 80, 40, 80, 120] : [20, 60, 20]);
      const f = window.requestAnimationFrame(() => setStage('flip'));
      return () => window.cancelAnimationFrame(f);
    }
    const t = window.setTimeout(() => setStage('result'), 1400);
    return () => window.clearTimeout(t);
  }, [shown, stage, s.match]);

  const act = (a: Parameters<typeof gameAct>[1]) =>
    start(async () => {
      setError(null);
      try {
        const r = await gameAct(s.id, a);
        if (r.state) setS(r.state);
        if (r.error) setError(r.error);
      } catch (e) {
        setError('No hay conexión con Vayro. Comprueba internet y vuelve a intentarlo.');
        reportError('afterdark.act', `${a}: ${e instanceof Error ? e.message : String(e)}`, location.pathname, navigator.userAgent);
      }
    });

  const invitedMe = s.status === 'invited' && !me.accepted;

  return (
    <div className={`ad ${s.match && stage === 'result' ? 'is-match' : ''}`}>
      <header className="ad-top">
        <span className="ad-brand">VAYRO <b>AFTER DARK</b></span>
        <Link className="ad-ghost" href="/afterdark">Partidas</Link>
      </header>

      <div className="ad-players">
        <span className="ad-p"><Avatar name={me.name} photoUrl={me.photo} />Tú{s.status === 'ready' && <i className={me.ready ? 'ok' : ''} />}</span>
        <span className="ad-vs">×</span>
        <span className="ad-p"><Avatar name={other.name} photoUrl={other.photo} />{otherFirst}{s.status === 'ready' && <i className={other.ready ? 'ok' : ''} />}</span>
      </div>

      {error && <p className="ad-err" role="alert">{error}</p>}

      {s.status === 'invited' && (
        <section className="ad-screen">
          <p className="ad-kicker">{s.deck.tagline}</p>
          <h1 className="ad-h">{invitedMe ? 'Want to play?' : `Esperando a ${otherFirst}…`}</h1>
          <p className="ad-p2">
            {invitedMe
              ? `${otherFirst} te invita a una partida de cartas. Cada uno recibe una carta al azar: si coinciden, AFTER DARK MATCH. Todo es voluntario.`
              : 'Invitación enviada: le salta en su móvil si tiene Vayro abierto, y si no, la verá en sus avisos. En cuanto acepte, os repartimos las cartas aquí mismo.'}
          </p>
          {invitedMe ? (
            <div className="ad-actions">
              <button type="button" className="ad-btn" onClick={() => act('accept')} disabled={pending}>Aceptar</button>
              <button type="button" className="ad-ghost" onClick={() => act('decline')} disabled={pending}>Ahora no</button>
            </div>
          ) : (
            <div className="ad-wait" aria-hidden><i /><i /><i /></div>
          )}
        </section>
      )}

      {s.status === 'ready' && (
        <section className="ad-screen">
          <div className="ad-table">
            <AdCardView card={null} flipped={false} label="Tu carta" />
            <AdCardView card={null} flipped={false} label={otherFirst} />
          </div>
          <h1 className="ad-h">Your cards are ready.</h1>
          {!me.ready ? (
            <>
              <p className="ad-p2">Las cartas se revelan a la vez cuando los dos estéis listos.</p>
              <div className="ad-actions"><button type="button" className="ad-btn" onClick={() => act('ready')} disabled={pending}>Reveal cards</button></div>
            </>
          ) : (
            <>
              <p className="ad-p2">Listo. Las cartas se giran en cuanto {otherFirst} pulse «Reveal cards».</p>
              <div className="ad-wait" aria-hidden><i /><i /><i /></div>
            </>
          )}
        </section>
      )}

      {(s.status === 'revealed' || s.status === 'done') && (
        <section className="ad-screen">
          <div className="ad-table">
            <AdCardView card={me.card} flipped={stage !== 'hidden'} label="Tu carta" />
            <AdCardView card={other.card} flipped={stage !== 'hidden'} delay={120} label={otherFirst} />
          </div>

          {stage === 'result' && (
            <div className="ad-result">
              {s.match ? (
                <div className="ad-match">
                  <span className="ad-match-k">AFTER DARK MATCH</span>
                  <b>SAME ENERGY. YOU GOT A MATCH.</b>
                  <span>Los dos tenéis {me.card?.name}. Se desbloquea una experiencia especial.</span>
                </div>
              ) : (
                <div className="ad-mix">
                  <span className="ad-match-k">{me.card?.name} × {other.card?.name}</span>
                  <span>Cartas distintas: os toca una experiencia combinada.</span>
                </div>
              )}

              {s.status === 'revealed' && s.challenge && (
                <article className="ad-ch" key={s.challenge.id}>
                  <span className="ad-cat">{s.challenge.category || (s.match ? 'Match' : 'Combo')}</span>
                  <h2>{s.challenge.title}</h2>
                  <p>{s.challenge.body}</p>
                  {me.card?.prompt && !s.match && <p className="ad-prompt"><span>Tu carta te pregunta</span>{me.card.prompt}</p>}
                  <div className="ad-actions">
                    <button type="button" className="ad-btn" onClick={() => act('complete')} disabled={pending}>Hecho</button>
                    <button type="button" className="ad-ghost" onClick={() => act('change')} disabled={pending}>Cambiar reto</button>
                    <button type="button" className="ad-ghost" onClick={() => act('skip')} disabled={pending}>Saltar</button>
                  </div>
                  <p className="ad-fine">Todo es voluntario: cambiar o saltar no tiene ninguna consecuencia.</p>
                </article>
              )}

              {s.status === 'done' && (
                <div className="ad-end">
                  <h2 className="ad-h" style={{ fontSize: 28 }}>Reto completado</h2>
                  <p className="ad-p2">¿Os lo guardáis? Un recuerdo con la carta, el reto y, si los dos queréis, una foto.</p>
                  <MemoryForm partnerId={other.id} partnerName={otherFirst} gameId={s.id} title={`${s.match ? 'AFTER DARK MATCH' : 'AFTER DARK'} · ${me.card?.name ?? ''}${s.challenge ? ` · ${s.challenge.title}` : ''}`} dark />
                  <div className="ad-actions">
                    <form action={inviteToPlay}><input type="hidden" name="other" value={other.id} /><button className="ad-btn" type="submit">Otra partida</button></form>
                    <form action={openChat}><input type="hidden" name="other" value={other.id} /><button className="ad-ghost" type="submit">Escribirle</button></form>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {isLive(s.status) && (
        <div className="ad-leave">
          {leaving ? (
            <>
              <span>¿Terminar la partida para los dos?</span>
              <button type="button" className="ad-ghost" onClick={() => act('leave')} disabled={pending}>Sí, terminar</button>
              <button type="button" className="ad-ghost" onClick={() => setLeaving(false)}>No</button>
            </>
          ) : (
            <button type="button" className="ad-link" onClick={() => setLeaving(true)}>Terminar partida</button>
          )}
        </div>
      )}

      {(s.status === 'declined' || s.status === 'cancelled') && (
        <section className="ad-screen">
          <h1 className="ad-h">{s.status === 'declined' ? 'Ahora no.' : 'Partida terminada.'}</h1>
          <p className="ad-p2">{s.status === 'declined' ? 'Sin problema: rechazar no tiene ninguna consecuencia.' : 'Podéis empezar otra cuando queráis.'}</p>
          <div className="ad-actions">
            <form action={inviteToPlay}><input type="hidden" name="other" value={other.id} /><button className="ad-btn" type="submit">Invitar de nuevo</button></form>
            <Link className="ad-ghost" href="/afterdark"><Icon name="back" />Mis partidas</Link>
          </div>
        </section>
      )}
    </div>
  );
}
