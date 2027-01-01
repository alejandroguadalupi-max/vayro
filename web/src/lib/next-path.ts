/** Acepta solo rutas internas para redirigir tras el login (evita redirecciones abiertas). */
export function safeNext(raw: unknown, fallback = '/salir'): string {
  const s = typeof raw === 'string' ? raw : '';
  if (!s.startsWith('/') || s.startsWith('//') || s.startsWith('/\\') || s.length > 300) return fallback;
  return s;
}
export const NEXT_COOKIE = 'tap_next';
