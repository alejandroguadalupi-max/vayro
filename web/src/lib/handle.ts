// Validación del @usuario. La base de datos aplica las mismas reglas (formato, reservados).
export const HANDLE_RE = /^[a-z0-9._]{3,24}$/;

export const RESERVED = new Set([
  'admin', 'api', 'app', 'auth', 'ayuda', 'blog', 'c', 'q', 'r', 't', 'u', 'rrpp', 'help', 'login', 'logout', 'panel', 'perfil',
  'privacidad', 'precios', 'root', 'soporte', 'support', 'tap', 'tapcase', 'www', 'null', 'undefined',
  'apple', 'instagram', 'tiktok', 'linkedin', 'google', 'spotify', 'youtube',
]);

export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@/, '').toLowerCase();
}

export function handleProblem(handle: string): string | null {
  if (!handle) return 'Elige un nombre de usuario.';
  if (!HANDLE_RE.test(handle)) return 'De 3 a 24 caracteres: minúsculas, números, punto o guion bajo.';
  if (RESERVED.has(handle)) return `@${handle} está reservado.`;
  return null;
}
