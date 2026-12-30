'use client';

import { useState } from 'react';
import { ROULETTE, rouletteSpin } from '@/lib/night';
import { Icon } from './Icon';

const N = ROULETTE.length;
const SEG = 360 / N;
const COLORS = ['#ff4f86', '#8a2bd1', '#2f45ff', '#ff9a3c'];

/**
 * Ruleta para dos: al guardaros el contacto os toca hacer algo juntos.
 * La semilla son vuestros nombres, así que si los dos la giráis os sale lo mismo.
 */
export function Roulette({ seed, title = 'Ruleta para los dos', compact }: { seed: string; title?: string; compact?: boolean }) {
  const [n, setN] = useState(0);
  const [deg, setDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<number | null>(null);

  const spin = () => {
    if (spinning) return;
    const idx = rouletteSpin(seed, n);
    // El puntero está arriba: el centro del segmento idx tiene que acabar en 0°.
    const target = 360 - (idx * SEG + SEG / 2);
    const base = Math.ceil(deg / 360) * 360;
    setDeg(base + 360 * 5 + target);
    setSpinning(true);
    setResult(null);
    navigator.vibrate?.(15);
    window.setTimeout(() => {
      setSpinning(false);
      setResult(idx);
      setN((x) => x + 1);
      navigator.vibrate?.([20, 50, 20]);
    }, 3300);
  };

  const bg = `conic-gradient(${ROULETTE.map((_, i) => `${COLORS[i % COLORS.length]} ${i * SEG}deg ${(i + 1) * SEG}deg`).join(',')})`;

  return (
    <div className={`roul ${compact ? 'compact' : ''}`}>
      <div className="roul-k"><Icon name="spark" /> {title}</div>
      <p className="roul-sub">Os habéis guardado: ahora os toca hacer algo juntos. Si los dos la giráis, os sale lo mismo.</p>
      <div className="roul-wheel-wrap">
        <span className="roul-ptr" aria-hidden />
        <div className="roul-wheel" style={{ background: bg, transform: `rotate(${deg}deg)` }} aria-hidden>
          {ROULETTE.map((_, i) => (
            <span key={i} style={{ transform: `rotate(${i * SEG + SEG / 2}deg)` }}><i>{i + 1}</i></span>
          ))}
        </div>
        <button type="button" className="roul-hub" onClick={spin} disabled={spinning} aria-label="Girar la ruleta">
          {spinning ? '…' : n === 0 ? 'Girar' : 'Otra'}
        </button>
      </div>
      <p className={`roul-res ${result !== null ? 'on' : ''}`} aria-live="polite">
        {result !== null ? ROULETTE[result] : spinning ? 'Girando…' : 'Toca el centro para girar'}
      </p>
    </div>
  );
}
