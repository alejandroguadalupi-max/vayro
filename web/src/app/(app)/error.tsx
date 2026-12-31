'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { reportError } from '../report';

/** Si algo falla dentro de la app, se ve un aviso claro (y nunca una pantalla en negro). */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    reportError('app.error', `${error.digest ? `[${error.digest}] ` : ''}${error.message}\n${error.stack ?? ''}`.slice(0, 1500), location.pathname, navigator.userAgent);
  }, [error]);
  return (
    <div className="apperr" role="alert">
      <h1>Algo ha fallado</h1>
      <p>No se ha podido cargar esta pantalla. Vuelve a intentarlo; si se repite, dime qué estabas haciendo y el código de abajo.</p>
      <div className="row">
        <button type="button" className="btn acc" onClick={() => reset()}>Reintentar</button>
        <Link className="btn sec" href="/panel">Ir al inicio</Link>
      </div>
      <code>{error.digest ? `Código: ${error.digest}` : error.message}</code>
    </div>
  );
}
