'use server';

import { revalidatePath } from 'next/cache';
import { requireProfile } from '@/lib/dal';
import { notify } from '@/lib/notify';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { removePhotos, uploadPhoto } from '@/lib/uploads';

export type MemoryState = { ok?: boolean; error?: string };

/** Guardar un recuerdo con una conexión. La foto es opcional y la otra persona tiene que aceptarla. */
export async function createMemory(_p: MemoryState, fd: FormData): Promise<MemoryState> {
  const me = await requireProfile();
  const partner = String(fd.get('partner') ?? '');
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc('vy_connected_with', { p_other: partner });
  if (!ok) return { error: 'Solo puedes guardar recuerdos con tus conexiones.' };
  const note = String(fd.get('note') ?? '').trim().slice(0, 500);
  const title = String(fd.get('title') ?? '').trim().slice(0, 120);
  const game = String(fd.get('game') ?? '');
  const photo = fd.get('photo');
  if (!note && !(photo instanceof File && photo.size)) return { error: 'Escribe algo o añade una foto.' };

  const up = await uploadPhoto('memories', me.id, photo);
  if (up.error) return { error: up.error };
  const admin = createAdminClient();
  const { error } = await admin.from('memories').insert({
    created_by: me.id,
    partner_id: partner,
    game_id: /^[0-9a-f-]{36}$/i.test(game) ? game : null,
    title,
    note,
    photo_path: up.path ?? null,
  });
  if (error) {
    if (up.path) await removePhotos('memories', [up.path]);
    return { error: 'No se pudo guardar el recuerdo.' };
  }
  const name = (me.display_name || me.handle).split(' ')[0];
  await notify({
    profileId: partner,
    kind: 'memory',
    title: `${name} ha guardado un recuerdo de vuestra noche`,
    body: up.path ? 'Quiere compartir una foto contigo. Solo se guarda si la aceptas.' : note.slice(0, 120),
    href: '/recuerdos',
  });
  revalidatePath('/recuerdos');
  revalidatePath('/contactos/[id]', 'page');
  return { ok: true };
}

/** La otra persona acepta o rechaza la foto. Si la rechaza, se borra. */
export async function answerPhoto(fd: FormData) {
  const me = await requireProfile();
  const id = String(fd.get('id') ?? '');
  const accept = fd.get('ok') === '1';
  const admin = createAdminClient();
  const { data: m } = await admin.from('memories').select('id, partner_id, photo_path').eq('id', id).maybeSingle();
  if (!m || m.partner_id !== me.id || !m.photo_path) return;
  if (accept) await admin.from('memories').update({ photo_ok: true }).eq('id', id);
  else {
    await removePhotos('memories', [m.photo_path as string]);
    await admin.from('memories').update({ photo_path: null, photo_ok: false }).eq('id', id);
  }
  revalidatePath('/recuerdos');
  revalidatePath('/contactos/[id]', 'page');
}

/** Cualquiera de los dos puede borrar un recuerdo (desaparece para ambos, con su foto). */
export async function deleteMemory(fd: FormData) {
  await requireProfile();
  const supabase = await createClient();
  const { data: m } = await supabase.from('memories').select('id, photo_path').eq('id', String(fd.get('id') ?? '')).maybeSingle();
  if (!m) return;
  const { error } = await supabase.from('memories').delete().eq('id', m.id);
  if (!error && m.photo_path) await removePhotos('memories', [m.photo_path as string]);
  revalidatePath('/recuerdos');
  revalidatePath('/contactos/[id]', 'page');
}
