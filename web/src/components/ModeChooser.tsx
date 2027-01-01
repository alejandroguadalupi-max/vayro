'use client';

import { useState, useTransition } from 'react';
import { setMeet, setSalirPublic } from '@/app/(app)/ajustes/actions';
import { Icon } from './Icon';

/**
 * Una sola app, dos formas de usarla: todo el mundo usa la parte de salir (dónde vais, quién va, estados, liga);
 * la de conocer gente (tarjeta, personas, chats, ❤️) solo quien la quiere.
 */
export function ModeChooser() {
  const [busy, start] = useTransition();
  const [err, setErr] = useState('');
  const choose = (on: boolean) =>
    start(async () => {
      const r = await setMeet(on);
      if (r.error) setErr(r.error);
    });
  return (
    <section className="mc" aria-label="Cómo vas a usar Vayro">
      <h2>¿Cómo vas a usar Vayro?</h2>
      <p>Puedes cambiarlo cuando quieras en Ajustes.</p>
      <div className="mc-o">
        <button type="button" onClick={() => choose(false)} disabled={busy}>
          <span className="mc-e">🪩</span>
          <b>Solo para salir</b>
          <small>Dónde va la gente, cuántos van, estados de fiesta y tu liga. Sin tarjeta ni chats.</small>
        </button>
        <button type="button" className="hi" onClick={() => choose(true)} disabled={busy}>
          <span className="mc-e">💘</span>
          <b>Salir y conocer gente</b>
          <small>Todo lo anterior, más tu tarjeta, guardaros con un toque, chats de una noche y ❤️.</small>
        </button>
      </div>
      {err && <p className="formerr" role="alert">{err}</p>}
    </section>
  );
}

/** Ajustes de Salir: modo de uso y cuenta pública o privada (independiente de la tarjeta). */
export function SalirSettings({ meet, pub }: { meet: boolean; pub: boolean }) {
  const [m, setM] = useState(meet);
  const [p, setP] = useState(pub);
  const [msg, setMsg] = useState('');
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<{ ok?: string; error?: string }>, undo: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.error) undo();
      setMsg(r.error ?? r.ok ?? '');
    });
  return (
    <div className="ss">
      <div className="ss-row">
        <span><b>Conocer gente</b><small>Tarjeta, personas, chats y ❤️. Si lo apagas, Vayro es solo para salir y nadie puede darte ❤️.</small></span>
        <button type="button" role="switch" aria-checked={m} className={`sw ${m ? 'on' : ''}`} disabled={busy} onClick={() => { const v = !m; setM(v); run(() => setMeet(v), () => setM(!v)); }}><i /></button>
      </div>
      <div className="ss-row">
        <span>
          <b>Cuenta pública en Salir</b>
          <small>{p ? 'Cualquiera en Vayro ve tus estados. ' : 'Privada: en las listas sales con tu nombre y tu foto, pero tus estados solo los ve tu gente (Liga y conexiones). '}Tu tarjeta no cambia: para pasarla hace falta tu QR.</small>
        </span>
        <button type="button" role="switch" aria-checked={p} className={`sw ${p ? 'on' : ''}`} disabled={busy} onClick={() => { const v = !p; setP(v); run(() => setSalirPublic(v), () => setP(!v)); }}><i /></button>
      </div>
      {msg && <p className="small mute" role="status"><Icon name="check" size={14} /> {msg}</p>}
    </div>
  );
}
