'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin';
import { createAdminClient } from '@/lib/supabase/admin';

const str = (fd: FormData, k: string, max = 400) => String(fd.get(k) ?? '').trim().slice(0, max);
const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const RARITIES = ['normal', 'especial', 'rara', 'limitada'];
const done = () => revalidatePath('/admin');

export async function saveRarities(fd: FormData) {
  await requireAdmin();
  const db = createAdminClient();
  for (const r of RARITIES) {
    const w = Math.max(0, Math.min(1000, Math.round(Number(fd.get(r)) || 0)));
    await db.from('ad_rarities').update({ weight: w }).eq('id', r);
  }
  done();
}

export async function saveFamily(fd: FormData) {
  await requireAdmin();
  const id = slug(str(fd, 'id', 30));
  if (id.length < 2) return;
  await createAdminClient().from('ad_families').upsert({ id, deck_id: str(fd, 'deck', 30) || 'after-dark', name: str(fd, 'name', 40) || id, tagline: str(fd, 'tagline', 80), sort: Number(fd.get('sort')) || 0 });
  done();
}

export async function saveCard(fd: FormData) {
  await requireAdmin();
  const id = slug(str(fd, 'id', 40));
  const rarity = str(fd, 'rarity', 20);
  if (id.length < 2 || !RARITIES.includes(rarity)) return;
  await createAdminClient().from('ad_cards').upsert({
    id,
    deck_id: str(fd, 'deck', 30) || 'after-dark',
    family_id: str(fd, 'family', 30),
    name: str(fd, 'name', 40) || id,
    subtitle: str(fd, 'subtitle', 80),
    glyph: str(fd, 'glyph', 4) || '✦',
    rarity,
    active: fd.get('active') === 'on',
    sort: Number(fd.get('sort')) || 0,
  });
  done();
}

export async function deleteCard(fd: FormData) {
  await requireAdmin();
  await createAdminClient().from('ad_cards').delete().eq('id', str(fd, 'id', 40));
  done();
}

export async function addChallenge(fd: FormData) {
  await requireAdmin();
  const kind = str(fd, 'kind', 10);
  const title = str(fd, 'title', 80);
  const body = str(fd, 'body', 400);
  if (!['solo', 'match', 'combo'].includes(kind) || title.length < 2 || body.length < 4) return;
  const row: Record<string, unknown> = { kind, title, body, category: str(fd, 'category', 30) };
  if (kind === 'combo') {
    const [a, b] = [str(fd, 'family_a', 30), str(fd, 'family_b', 30)].sort();
    if (!a || !b) return;
    row.family_a = a;
    row.family_b = b;
  } else {
    row.card_id = str(fd, 'card', 40);
    if (!row.card_id) return;
  }
  await createAdminClient().from('ad_challenges').insert(row);
  done();
}

export async function toggleChallenge(fd: FormData) {
  await requireAdmin();
  await createAdminClient().from('ad_challenges').update({ active: fd.get('active') === '1' }).eq('id', str(fd, 'id', 40));
  done();
}

export async function deleteChallenge(fd: FormData) {
  await requireAdmin();
  await createAdminClient().from('ad_challenges').delete().eq('id', str(fd, 'id', 40));
  done();
}
