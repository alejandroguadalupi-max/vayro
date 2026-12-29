import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { activeView, toPublic, type ProfileRow, type PublicProfile, type View } from '@/lib/profile';

export type Resolved =
  | { kind: 'found'; row: ProfileRow; pub: PublicProfile; view: View }
  | { kind: 'moved'; handle: string }
  | { kind: 'missing' };

/**
 * Lee un perfil con la clave secreta y devuelve solo lo visible en el modo activo.
 * `row` contiene datos privados: no lo pases nunca a un componente de cliente.
 */
export async function resolveProfile(handleRaw: string): Promise<Resolved> {
  const handle = handleRaw.toLowerCase();
  if (!/^[a-z0-9._]{3,24}$/.test(handle)) return { kind: 'missing' };
  const admin = createAdminClient();
  const { data, error } = await admin.from('profiles').select('*').eq('handle', handle).maybeSingle();
  if (error) throw new Error(error.message);
  if (data) {
    const row = data as ProfileRow;
    const view = activeView(row);
    return { kind: 'found', row, view, pub: toPublic(row, view) };
  }
  const { data: moved } = await admin
    .from('handle_history')
    .select('profile_id, changed_at')
    .eq('old_handle', handle)
    .maybeSingle();
  if (moved && Date.now() - new Date(moved.changed_at).getTime() < 90 * 864e5) {
    const { data: cur } = await admin.from('profiles').select('handle').eq('id', moved.profile_id).maybeSingle();
    if (cur) return { kind: 'moved', handle: cur.handle };
  }
  return { kind: 'missing' };
}

export async function resolveProfileById(id: string): Promise<{ row: ProfileRow; pub: PublicProfile } | null> {
  const admin = createAdminClient();
  const { data } = await admin.from('profiles').select('*').eq('id', id).maybeSingle();
  if (!data) return null;
  const row = data as ProfileRow;
  return { row, pub: toPublic(row, activeView(row)) };
}
