'use client';

import { useEffect } from 'react';
import { reportError } from './report';

/** Último recurso si falla hasta la estructura de la página. Estilos en línea: aquí no llega el CSS. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportError('global.error', `${error.digest ? `[${error.digest}] ` : ''}${error.message}\n${error.stack ?? ''}`.slice(0, 1500), location.pathname, navigator.userAgent);
  }, [error]);
  return (
    <html lang="es">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0B0709', color: '#F5EFF1', fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: 20 }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Algo ha fallado</h1>
          <p style={{ color: '#A8979D' }}>Vuelve a intentarlo en un momento.</p>
          <button type="button" onClick={() => reset()} style={{ marginTop: 16, padding: '12px 22px', borderRadius: 14, border: 0, background: '#C2334F', color: '#fff', fontSize: 16 }}>Reintentar</button>
          <p style={{ marginTop: 14, fontSize: 12, color: '#A8979D' }}>{error.digest ? `Código: ${error.digest}` : error.message}</p>
        </div>
      </body>
    </html>
  );
}
