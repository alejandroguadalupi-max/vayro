import type { Metadata } from 'next';
import Link from 'next/link';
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
  const st = data as AdState;
  // La otra persona borró su cuenta: la partida ya no se puede jugar.
  if (!st.players?.some((p) => p.id === st.me) || st.players.length < 2) {
    return (
      <div className="adwrap">
        <div className="ad ad-screen" style={{ paddingTop: 40 }}>
          <span className="ad-brand">VAYRO <b>AFTER DARK</b></span>
          <h1 className="ad-h">Esta partida ya no existe.</h1>
          <p className="ad-p2">La otra persona ya no está en Vayro. Invita a otra conexión cuando quieras.</p>
          <div className="ad-actions"><Link className="ad-btn" href="/afterdark">Volver</Link></div>
        </div>
      </div>
    );
  }
  return (
    <div className="adwrap">
      <Game initial={data as AdState} />
    </div>
  );
}
