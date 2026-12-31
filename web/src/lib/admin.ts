import 'server-only';
import { notFound } from 'next/navigation';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';

/** Solo administradores (tabla admins). Para el resto, la página no existe. */
export async function requireAdmin() {
  const me = await requireProfile('/admin');
  const supabase = await createClient();
  const { data } = await supabase.from('admins').select('profile_id').eq('profile_id', me.id).maybeSingle();
  if (!data) notFound();
  return me;
}
