import { setPaused } from '@/app/(app)/actions';
import { Icon } from './Icon';
import { Submit } from './Submit';

/** Interruptor de pausa: con él activado, la funda, el QR y el enlace solo muestran un aviso. */
export function PauseToggle({ paused }: { paused: boolean }) {
  return (
    <form action={setPaused} className={`pausecard ${paused ? 'on' : ''}`}>
      <input type="hidden" name="paused" value={paused ? '0' : '1'} />
      <Icon name={paused ? 'pause' : 'play'} />
      <span className="t">
        <b>{paused ? 'Tu Vayro está en pausa' : 'Tu Vayro está activo'}</b>
        <span>{paused ? 'Quien toque tu funda, escanee tu QR o abra tu enlace solo ve un aviso. Ningún dato.' : 'Tu funda, tu QR y tu enlace abren tu tarjeta.'}</span>
      </span>
      <Submit className={`btn sm ${paused ? 'acc' : 'sec'}`} pendingText="…">{paused ? 'Reactivar' : 'Pausar'}</Submit>
    </form>
  );
}
