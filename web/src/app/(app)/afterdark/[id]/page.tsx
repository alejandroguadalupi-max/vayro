import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import type { AdState } from '@/lib/afterdark';
import { Game } from './Game';

export const metadata: Metadata = { title: 'AFTER DARK' };

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireProfile(`/afterdark/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc('ad_state', { p_game: id });
  if (!data) notFound();
  return (
    <div className="adwrap">
      <Game initial={data as AdState} />
    </div>
  );
}
