'use server';

import { getUserId } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';

/** Guarda un fallo de la web (pantalla que no carga, botón que falla) para poder arreglarlo. Nunca lanza. */
export async function reportError(place: string, message: string, url: string, agent: string): Promise<void> {
  try {
    if (!(await getUserId())) return;
    console.error('[web] %s %s: %s', place, url, message);
    const supabase = await createClient();
    await supabase.rpc('vy_log_error', { p_place: place, p_message: message, p_url: url, p_agent: agent });
  } catch {}
}
