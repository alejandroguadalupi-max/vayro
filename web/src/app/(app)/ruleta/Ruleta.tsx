'use client';

import Link from 'next/link';
import { startTransition, useActionState, useRef, useState } from 'react';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { shrinkImage } from '@/lib/image-client';
import { pickPrompt, SEG_ANGLE, SEGMENTS, spinTo, type Segment } from '@/lib/ruleta';
import { createMemory, type MemoryState } from '../recuerdos/actions';

export type Partner = { id: string; name: string; photo: string | null };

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

/** Foto juntos: se saca con la cámara y, si jugáis con una conexión, se guarda como recuerdo (tiene que aceptarla). */
function PhotoTogether({ partner, prompt }: { partner: Partner | null; prompt: string }) {
  const [s, action, pending] = useActionState<MemoryState, FormData>(createMemory, {});
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const first = partner?.name.split(' ')[0];

  if (s.ok) return <p className="rl-ok"><Icon name="check" /> Guardada en vuestros recuerdos. {first} tiene que aceptarla para que se comparta.</p>;
  return (
    <div className="rl-photo">
      {preview ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Vuestra foto" />
          {partner ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData();
                fd.set('partner', partner.id);
                fd.set('title', 'Foto juntos · La Ruleta');
                fd.set('note', prompt);
                if (photo) fd.set('photo', await shrinkImage(photo).catch(() => photo));
                startTransition(() => action(fd));
              }}
            >
              <label className="rl-consent">
                <input type="checkbox" required />
                <span>{first} está de acuerdo con guardar esta foto.</span>
              </label>
              {s.error && <p className="ad-err">{s.error}</p>}
              <div className="ad-actions">
                <button className="ad-btn" type="submit" disabled={pending}>{pending ? 'Guardando…' : 'Guardar en recuerdos'}</button>
                <button className="ad-ghost" type="button" onClick={() => { setPhoto(null); setPreview(null); }}>Repetir</button>
              </div>
            </form>
          ) : (
            <div className="ad-actions">
              <a className="ad-btn" href={preview} download="vayro-foto-juntos.jpg">Guardar en el móvil</a>
              <button className="ad-ghost" type="button" onClick={() => { setPhoto(null); setPreview(null); }}>Repetir</button>
            </div>
          )}
        </>
      ) : (
        <label className="ad-btn rl-cam">
          <Icon name="camera" />Sacar la foto
          <input
            type="file"
            accept="image/*"
            capture="user"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setPhoto(f);
              setPreview(URL.createObjectURL(f));
            }}
          />
        </label>
      )}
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
        <span className="ad-brand">VAYRO <b>LA RULETA</b></span>
        <button type="button" className="ad-ghost rl-with" onClick={() => setPicking((x) => !x)} aria-expanded={picking}>
          {partner ? <><Avatar name={partner.name} photoUrl={partner.photo} />Con {first}</> : <>¿Con quién?</>}
        </button>
      </header>

      {picking && (
        <div className="rl-pick">
          <p className="ad-p2">Juega con quien tengas al lado. Si es una de tus conexiones, la foto juntos se puede guardar en vuestros recuerdos.</p>
          <div className="rl-people">
            <button type="button" className={`rl-person ${!partner ? 'on' : ''}`} onClick={() => { setPartner(null); setPicking(false); }}>
              <span className="av md rl-new">+</span><span>Alguien nuevo</span>
            </button>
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
          <h1 className="ad-h">Gira y rompe el hielo</h1>
          <p className="ad-p2">Un móvil, dos personas. Preguntas, confesiones, retos tontos y una foto juntos. Si algo no os apetece, se pasa y ya.</p>
        </div>
      )}

      <Wheel angle={angle} spinning={spinning} onEnd={land} />

      {seg && prompt ? (
        <article className="rl-card" key={prompt} style={{ ['--c' as string]: seg.color }}>
          <span className="rl-cat">{seg.emoji} {seg.label}</span>
          <h2>{prompt}</h2>
          <p className="rl-hint">{seg.hint}</p>
          {seg.id === 'foto' && <PhotoTogether key={round} partner={partner} prompt={prompt} />}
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
        <p className="rl-foot"><Link href="/chats">¿Os ha gustado? Seguid hablando por el chat</Link></p>
      )}
    </div>
  );
}
