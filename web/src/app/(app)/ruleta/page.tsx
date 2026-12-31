import type { Metadata } from 'next';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { Ruleta, type Partner } from './Ruleta';

export const metadata: Metadata = { title: 'La Ruleta' };

export default async function RuletaPage({ searchParams }: { searchParams: Promise<{ con?: string }> }) {
  await requireProfile('/ruleta');
  const { con } = await searchParams;
  const supabase = await createClient();
  const { data: conn } = await supabase.rpc('my_connections');
  const ids = ((conn ?? []) as { profile_id: string }[]).map((r) => r.profile_id);
  const { data: cs } = ids.length
    ? await supabase.from('contacts').select('name,linked_profile_id,card').in('linked_profile_id', ids).order('created_at', { ascending: false }).limit(30)
    : { data: [] };
  const people: Partner[] = ((cs ?? []) as { name: string; linked_profile_id: string; card: { photoUrl?: string | null } | null }[]).map((c) => ({
    id: c.linked_profile_id,
    name: c.name,
    photo: c.card?.photoUrl ?? null,
  }));
  const initial = people.find((p) => p.id === con) ?? null;
  return (
    <div className="adwrap">
      <Ruleta people={people} initial={initial} />
    </div>
  );
}
