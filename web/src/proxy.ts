import type { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/proxy';

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Todo salvo estáticos, imágenes, la redirección del chip y la vCard pública.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|c/|q/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
};
