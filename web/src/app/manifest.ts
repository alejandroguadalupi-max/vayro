import type { MetadataRoute } from 'next';

// Permite instalar Vayro en la pantalla de inicio: se abre como una app y recibe notificaciones.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Vayro',
    short_name: 'Vayro',
    description: 'A dónde sale todo el mundo esta noche, y tu grupo.',
    start_url: '/salir',
    scope: '/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#000000',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
