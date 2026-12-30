import type { MetadataRoute } from 'next';

// Permite instalar «Mi tarjeta» en la pantalla de inicio: se abre como una app, también sin conexión.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Mi tarjeta Vayro',
    short_name: 'Vayro',
    description: 'Tu tarjeta y tu QR, siempre a mano.',
    start_url: '/qr?app=1',
    scope: '/',
    display: 'standalone',
    background_color: '#F2F1ED',
    theme_color: '#2F45FF',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
