import type { NextConfig } from 'next';
import { fileURLToPath } from 'node:url';

const nextConfig: NextConfig = {
  // Casi todas las páginas dependen de la sesión o de la hora (modo activo), así que
  // trabajamos con renderizado dinámico clásico en lugar de Cache Components.
  cacheComponents: false,
  // Hay un package-lock.json suelto en el directorio de usuario: fijamos la raíz al proyecto.
  // Para abrir el servidor de desarrollo desde el móvil en la misma Wi-Fi (cámbiala si cambia tu IP).
  allowedDevOrigins: ['192.168.178.47'],
  turbopack: { root: fileURLToPath(new URL('.', import.meta.url)) },
  experimental: {
    // Volver a una página visitada hace menos de 60 s es instantáneo (las acciones la invalidan igualmente).
    staleTimes: { dynamic: 60, static: 300 },
    // Fotos del chat y de los recuerdos (se reducen en el móvil antes de subirlas).
    serverActions: { bodySizeLimit: '5mb' },
  },
  async rewrites() {
    return [
      { source: '/@:handle', destination: '/u/:handle' },
    ];
  },
  async redirects() {
    // La programación por horas se quitó: el modo se cambia desde Inicio.
    return [
      { source: '/modos', destination: '/panel', permanent: false },
      // AFTER DARK se sustituyó por La Ruleta (los avisos antiguos llevan aquí).
      { source: '/afterdark', destination: '/ruleta', permanent: false },
      { source: '/afterdark/:id', destination: '/ruleta', permanent: false },
      // Ya no se añaden personas a mano: solo intercambiando tarjetas.
      { source: '/contactos/nuevo', destination: '/escanear', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // La cámara solo se usa en /escanear, desde nuestro propio origen.
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
