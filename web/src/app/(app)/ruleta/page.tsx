import type { Metadata } from 'next';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { Ruleta, type Partner } from './Ruleta';

export const metadata: Metadata = { title: 'La Ruleta' };

type Row = { id: string; name: string; linked_profile_id: string | null; card: { photoUrl?: string | null } | null };

/** La Ruleta: el reto para los dos justo después de guardaros. Se abre con esa persona ya elegida. */
export default async function RuletaPage({ searchParams }: { searchParams: Promise<{ c?: string; con?: string }> }) {
  await requireProfile('/ruleta');
  const { c, con } = await searchParams;
  const supabase = await createClient();
  const [{ data: cs }, { data: conn }] = await Promise.all([
    supabase.from('contacts').select('id,name,linked_profile_id,card').not('linked_profile_id', 'is', null).order('created_at', { ascending: false }).limit(30),
    supabase.rpc('my_connections'),
  ]);
  const connected = new Set(((conn ?? []) as { profile_id: string }[]).map((r) => r.profile_id));
  const people: Partner[] = ((cs ?? []) as Row[]).map((r) => ({
    id: r.linked_profile_id!,
    contactId: r.id,
    name: r.name,
    photo: r.card?.photoUrl ?? null,
    connected: connected.has(r.linked_profile_id!),
  }));
  const initial = people.find((p) => p.contactId === c || p.id === con) ?? people[0] ?? null;
  return (
    <div className="adwrap">
      <Ruleta people={people} initial={initial} />
    </div>
  );
}
