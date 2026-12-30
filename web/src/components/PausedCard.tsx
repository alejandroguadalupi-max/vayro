import Link from 'next/link';
import { Logo } from './Logo';

/** Lo único que ve quien toca una funda, escanea un QR o abre el enlace de un perfil pausado. */
export function PausedCard() {
  return (
    <main className="ppwrap" style={{ paddingTop: 24 }}>
      <div className="pp" style={{ padding: '36px 24px', textAlign: 'center' }}>
        <Logo />
        <div className="pausedico" aria-hidden="true"><i /><i /></div>
        <h1 style={{ fontSize: 28 }}>Este Vayro está en pausa</h1>
        <p className="mute" style={{ marginTop: 10 }}>
          Su dueño lo ha pausado por un tiempo. No se muestra ningún dato. Si os acabáis de conocer, pídele que lo reactive desde su app.
        </p>
        <Link className="btn sec wide" style={{ marginTop: 22 }} href="/">Qué es Vayro</Link>
      </div>
    </main>
  );
}
