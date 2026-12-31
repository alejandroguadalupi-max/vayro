import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { localDate } from '@/lib/contacts';
import { characterFor } from '@/lib/night';
import { notify } from '@/lib/notify';
import { contactSnapshot, toPublic, type ProfileRow, type View } from '@/lib/profile';

/** Categoría por defecto al guardar a alguien: Business, o Fiesta/Social para Night. */
export function defaultCategory(categories: string[], view: View): string {
  if (view === 'business') return categories.includes('Business') ? 'Business' : categories[0] ?? 'Business';
  if (categories.includes('Fiesta')) return 'Fiesta';
  if (categories.includes('Social')) return 'Social';
  return categories[0] ?? 'Social';
}

export const TWIN_TAG = 'Mismo personaje';

/**
 * Cierra un intercambio: mi tarjeta (en el modo dado) entra en la agenda de la otra persona y le llega un aviso.
 * Solo se comparte lo que ese modo hace público. Si sois el mismo personaje, se celebra en los dos lados.
 */
export async function connectBack(me: ProfileRow, otherId: string, view: View): Promise<void> {
  const admin = createAdminClient();
  const { data: other } = await admin.from('profiles').select('id, timezone, categories').eq('id', otherId).maybeSingle();
  if (!other) return;
  const pub = toPublic(me, view);
  const snap = contactSnapshot(pub);
  const tz = (other.timezone as string) || 'Europe/Madrid';
  const twin = characterFor(me.id).id === characterFor(otherId).id;
  const { error } = await admin.from('contacts').insert({
    owner_id: other.id,
    linked_profile_id: me.id,
    name: pub.name || me.handle,
    ...snap,
    links: { ...snap.links, tap: me.handle },
    category: defaultCategory((other.categories as string[] | null) ?? [], view),
    met_on: localDate(tz),
    source: 'exchange',
    card: pub,
    mode: view,
    tags: twin ? [TWIN_TAG] : [],
  });
  // 23505: ya me tenía guardado. El aviso sale igual: el intercambio se ha cerrado.
  if (error && error.code !== '23505') return;
  const name = (me.display_name || me.handle).split(' ')[0];
  await notify({ profileId: other.id, kind: 'accepted', title: `Ya estás conectado con ${name}`, body: 'Tenéis el perfil del otro en la agenda.', href: '/contactos' });

  if (twin) {
    const c = characterFor(me.id);
    // Mi copia de su contacto también lleva la marca.
    const { data: mine } = await admin.from('contacts').select('id, tags').eq('owner_id', me.id).eq('linked_profile_id', otherId).maybeSingle();
    if (mine && !(mine.tags as string[]).includes(TWIN_TAG)) await admin.from('contacts').update({ tags: [...(mine.tags as string[]), TWIN_TAG] }).eq('id', mine.id);
    const body = `Los dos sois ${c.glyph} ${c.name}. Pasa muy pocas veces: queda marcado en vuestra agenda.`;
    await notify([
      { profileId: me.id, kind: 'achievement', title: '¡Habéis coincidido de personaje!', body, href: mine ? `/contactos/${mine.id}` : '/contactos' },
      { profileId: other.id, kind: 'achievement', title: '¡Habéis coincidido de personaje!', body, href: '/contactos' },
    ]);
  }
}
