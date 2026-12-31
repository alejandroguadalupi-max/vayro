'use client';

import { useFormStatus } from 'react-dom';
import { setPaused } from '@/app/(app)/actions';

function Switch({ on }: { on: boolean }) {
  const { pending } = useFormStatus();
  // Mientras se guarda, el interruptor ya muestra el estado nuevo.
  const shown = pending ? !on : on;
  return (
    <button type="submit" role="switch" aria-checked={shown} aria-label="Vayro activo" className={`sw ${shown ? 'on' : ''}`} disabled={pending}>
      <i aria-hidden />
    </button>
  );
}

/** Pausa: con Vayro apagado, tu QR, tu enlace y tu funda solo muestran un aviso. */
export function PauseToggle({ paused }: { paused: boolean }) {
  return (
    <form action={setPaused} className={`pausecard ${paused ? 'on' : ''}`}>
      <input type="hidden" name="paused" value={paused ? '0' : '1'} />
      <span className="t">
        <b>{paused ? 'Vayro en pausa' : 'Vayro activo'}</b>
        <span>{paused ? 'Quien abra tu tarjeta solo verá un aviso, ningún dato.' : 'Tu QR y tu enlace abren tu tarjeta.'}</span>
      </span>
      <Switch on={!paused} />
    </form>
  );
}
