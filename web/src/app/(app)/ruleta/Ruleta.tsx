'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { pickPrompt, SEG_ANGLE, SEGMENTS, spinTo, type Segment } from '@/lib/ruleta';
import { PhotoTogether } from '@/components/PhotoTogether';

export type Partner = { id: string; contactId: string; name: string; photo: string | null; connected: boolean };

const R = 150; // radio de la ruleta (viewBox 300×300)

function slice(i: number) {
  const a0 = ((i * SEG_ANGLE - 90) * Math.PI) / 180;
  const a1 = (((i + 1) * SEG_ANGLE - 90) * Math.PI) / 180;
  return `M${R},${R} L${R + R * Math.cos(a0)},${R + R * Math.sin(a0)} A${R},${R} 0 0 1 ${R + R * Math.cos(a1)},${R + R * Math.sin(a1)} Z`;
}

function Wheel({ angle, spinning, onEnd }: { angle: number; spinning: boolean; onEnd: () => void }) {
  return (
    <div className="rl-wheel">
      <span className="rl-pin" aria-hidden />
      <svg
        viewBox="0 0 300 300"
        style={{ transform: `rotate(${angle}deg)`, transition: spinning ? 'transform 4.2s cubic-bezier(.15,.75,.12,1)' : 'none' }}
        onTransitionEnd={onEnd}
        aria-hidden
      >
        {SEGMENTS.map((s, i) => {
          const mid = i * SEG_ANGLE + SEG_ANGLE / 2;
          return (
            <g key={s.id}>
              <path d={slice(i)} fill={s.color} stroke="#070507" strokeWidth="2" />
              <g transform={`rotate(${mid} ${R} ${R})`}>
                <text x={R} y={38} textAnchor="middle" fontSize="24">{s.emoji}</text>
                <text x={R} y={62} textAnchor="middle" fontSize="10.5" fill="#f3eff0" fontWeight="700" letterSpacing=".04em">{s.short.toUpperCase()}</text>
              </g>
            </g>
          );
        })}
        <circle cx={R} cy={R} r="30" fill="#070507" stroke="#c9ccd355" strokeWidth="2" />
      </svg>
      <span className="rl-hub" aria-hidden>VAYRO</span>
    </div>
  );
}

export function Ruleta({ people, initial }: { people: Partner[]; initial: Partner | null }) {
  const [partner, setPartner] = useState<Partner | null>(initial);
  const [picking, setPicking] = useState(false);
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [seg, setSeg] = useState<Segment | null>(null);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const used = useRef(new Set<string>());
  const next = useRef<Segment | null>(null);

  const spin = () => {
    if (spinning) return;
    const i = Math.floor(Math.random() * SEGMENTS.length);
    next.current = SEGMENTS[i];
    setSeg(null);
    setPrompt(null);
    setSpinning(true);
    navigator.vibrate?.(12);
    setAngle((a) => spinTo(a, i, 5, (Math.random() - 0.5) * SEG_ANGLE * 0.7));
  };

  const land = () => {
    if (!spinning || !next.current) return;
    const s = next.current;
    const p = pickPrompt(s, used.current);
    used.current.add(p);
    setSpinning(false);
    setSeg(s);
    setPrompt(p);
    setRound((r) => r + 1);
    navigator.vibrate?.([30, 60, 30]);
  };

  const another = () => {
    if (!seg) return;
    const p = pickPrompt(seg, used.current);
    used.current.add(p);
    setPrompt(p);
  };

  const first = partner?.name.split(' ')[0];

  return (
    <div className="ad rl">
      <header className="ad-top">
        <Link className="ad-ghost rl-back" href={partner ? `/contactos/${partner.contactId}` : '/contactos'} aria-label="Volver"><Icon name="back" /></Link>
        <span className="ad-brand">VAYRO <b>LA RULETA</b></span>
        <button type="button" className="ad-ghost rl-with" onClick={() => setPicking((x) => !x)} aria-expanded={picking}>
          {partner ? <><Avatar name={partner.name} photoUrl={partner.photo} />Con {first}</> : <>¿Con quién?</>}
        </button>
      </header>

      {picking && (
        <div className="rl-pick">
          <p className="ad-p2">{people.length ? '¿Con quién estás ahora?' : 'Primero guardaos: escanea su tarjeta o que escanee la tuya.'}</p>
          <div className="rl-people">
            {people.map((p) => (
              <button key={p.id} type="button" className={`rl-person ${partner?.id === p.id ? 'on' : ''}`} onClick={() => { setPartner(p); setPicking(false); }}>
                <Avatar name={p.name} photoUrl={p.photo} size="md" /><span>{p.name.split(' ')[0]}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {round === 0 && !spinning && (
        <div className="rl-intro">
          <h1 className="ad-h">{first ? `${first} y tú. Gira.` : 'Gira si te atreves'}</h1>
          <p className="ad-p2">Verdades, retos, cosas al oído y una foto juntos. Un poco de picante para romper el hielo. Si algo no os apetece, se pasa y se gira otra vez.</p>
        </div>
      )}

      <Wheel angle={angle} spinning={spinning} onEnd={land} />

      {seg && prompt ? (
        <article className="rl-card" key={prompt} style={{ ['--c' as string]: seg.color }}>
          <span className="rl-cat">{seg.emoji} {seg.label}</span>
          <h2>{prompt}</h2>
          <p className="rl-hint">{seg.hint}</p>
          {seg.id === 'foto' && partner && <div className="rl-photo"><PhotoTogether key={round} partner={partner} note={prompt} title="Foto juntos · La Ruleta" cta="Sacar la foto" /></div>}
          <div className="ad-actions">
            <button type="button" className="ad-btn" onClick={spin}>Girar otra vez</button>
            <button type="button" className="ad-ghost" onClick={another}>Otra de {seg.label.toLowerCase()}</button>
          </div>
        </article>
      ) : (
        <div className="ad-actions rl-go">
          <button type="button" className="ad-btn" onClick={spin} disabled={spinning}>{spinning ? 'Girando…' : 'Girar'}</button>
        </div>
      )}

      {partner && round > 0 && (
        <p className="rl-foot"><Link href={`/contactos/${partner.contactId}`}>Ir a la ficha de {first}</Link></p>
      )}
    </div>
  );
}
