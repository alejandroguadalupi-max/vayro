'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Mantiene la tarjeta al día: al volver a la app se refresca, así cambia de color si has cambiado de modo. */
export function CardTools() {
  const router = useRouter();
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    const onVisible = () => document.visibilityState === 'visible' && router.refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [router]);
  return null;
}
