'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/dal';
import { SUPABASE_URL } from '@/lib/env';
import { asStyle } from '@/lib/cardstyle';
import { firstError, profileEditSchema, type ProfileEdit } from '@/lib/validation';

export type SaveResult = { ok: true } | { ok: false; error: string };

export async function saveProfile(input: ProfileEdit): Promise<SaveResult> {
  const me = await requireProfile();
  const parsed = profileEditSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const d = parsed.data;

  // Solo fotos subidas a la carpeta propia del bucket (nada de imágenes externas).
  const ownPrefix = `${SUPABASE_URL}/storage/v1/object/public/avatars/${me.id}/`;
  if (d.photo_url && !d.photo_url.startsWith(ownPrefix)) return { ok: false, error: 'La foto no es válida. Súbela de nuevo.' };

  const supabase = await createClient();
  const { card_style, ...rest } = d;
  const { error } = await supabase
    .from('profiles')
    .update({
      ...rest,
      tagline: d.taglines.night,
      projects: d.projects.filter((p) => p.title),
      game: d.game.filter((g) => g.a && g.b).map((g) => ({ a: g.a, b: g.b, pick: g.pick })),
    })
    .eq('id', me.id);
  if (error) return { ok: false, error: 'No se pudo guardar. Revisa los campos e inténtalo de nuevo.' };
  if (card_style) {
    const { error: se } = await supabase.from('profiles').update({ card_style: asStyle(card_style) }).eq('id', me.id);
    if (se) {
      revalidatePath(`/u/${me.handle}`);
      return { ok: false, error: 'Tu perfil se ha guardado, pero el estilo de la tarjeta todavía no: falta un paso en la base de datos.' };
    }
  }

  revalidatePath('/editor');
  revalidatePath(`/u/${me.handle}`);
  return { ok: true };
}
