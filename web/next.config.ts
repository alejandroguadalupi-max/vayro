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
  async rewrites() {
    return [
      { source: '/@:handle', destination: '/u/:handle' },
      { source: '/@:handle/vcard', destination: '/u/:handle/vcard' },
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
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
