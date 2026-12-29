import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL } from '@/lib/env';

/**
 * Cliente con la clave secreta: se salta RLS. Úsalo solo en el servidor y solo para:
 * - leer un perfil y filtrarlo antes de mostrarlo (perfil público, vCard, redirección del chip),
 * - crear solicitudes y denuncias ya validadas,
 * - borrar la cuenta.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!SUPABASE_URL || !key) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY.');
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
