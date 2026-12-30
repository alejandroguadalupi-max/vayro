import { setPaused } from '@/app/(app)/actions';
import { Submit } from './Submit';

const Power = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
    <path d="M12 3v8" />
    <path d="M6.3 6.8a8 8 0 1011.4 0" />
  </svg>
);

/** Interruptor de pausa con aspecto de núcleo de energía: con él apagado, la funda, el QR y el enlace solo muestran un aviso. */
export function PauseToggle({ paused }: { paused: boolean }) {
  return (
    <form action={setPaused} className={`pwr ${paused ? 'off' : 'on'}`}>
      <input type="hidden" name="paused" value={paused ? '0' : '1'} />
      <div className="pwr-core">
        <span className="pwr-ring" aria-hidden />
        <Submit className="pwr-btn" pendingText="…">
          <Power />
          <span className="sr-only">{paused ? 'Reactivar Vayro' : 'Pausar Vayro'}</span>
        </Submit>
      </div>
      <div className="pwr-t">
        <span className="pwr-st"><i aria-hidden />{paused ? 'Sistema en pausa' : 'Sistema activo'}</span>
        <b>{paused ? 'Tu Vayro está apagado' : 'Tu Vayro está en línea'}</b>
        <span>{paused ? 'Quien toque tu funda, escanee tu QR o abra tu enlace solo ve un aviso. Toca el botón para volver.' : 'Funda, QR y enlace abren tu tarjeta. Toca el botón para desaparecer al instante.'}</span>
      </div>
    </form>
  );
}
