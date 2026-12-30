import type { Metadata } from 'next';
import Link from 'next/link';
import { BigCard } from '@/components/ContactCard';
import { Icon } from '@/components/Icon';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { localDate, matchesQuery, type ContactRow } from '@/lib/contacts';
import { Deck } from './Deck';

export const metadata: Metadata = { title: 'Tarjetas' };

export default async function DeckPage({ searchParams }: { searchParams: Promise<{ cat?: string; q?: string }> }) {
  const me = await requireProfile('/contactos/tarjetas');
  const sp = await searchParams;
  const supabase = await createClient();
  let query = supabase.from('contacts').select('*').order('met_on', { ascending: false }).order('created_at', { ascending: false }).limit(500);
  if (sp.cat) query = query.eq('category', sp.cat);
  const { data, error } = await query;
  if (error) throw new Error('No se pudo cargar la agenda.');
  const list = ((data ?? []) as ContactRow[]).filter((c) => matchesQuery(c, sp.q ?? ''));
  const today = localDate(me.timezone);

  return (
    <div className="wrap page deckpage">
      <div className="row between">
        <Link className="btn ghost sm" href="/contactos" style={{ paddingLeft: 0 }}><Icon name="back" />Contactos</Link>
        <span className="small mute">{list.length} tarjeta{list.length === 1 ? '' : 's'}</span>
      </div>
      <div className="scroll" style={{ marginTop: 10 }}>
        <div className="chips">
          <Link className={`chip ${!sp.cat ? 'on' : ''}`} href="/contactos/tarjetas" style={{ textDecoration: 'none' }}>Todas</Link>
          {me.categories.map((c) => (
            <Link key={c} className={`chip ${sp.cat === c ? 'on' : ''}`} href={`/contactos/tarjetas?cat=${encodeURIComponent(c)}`} style={{ textDecoration: 'none' }}>{c}</Link>
          ))}
        </div>
      </div>
      {list.length === 0 ? (
        <div className="empty" style={{ marginTop: 20 }}>
          <h3>Ninguna tarjeta {sp.cat ? `en ${sp.cat}` : 'todavía'}</h3>
          <p>Escanea el QR de alguien o toca su funda para guardar su tarjeta.</p>
          <Link className="btn acc" href="/escanear"><Icon name="scan" />Escanear QR</Link>
        </div>
      ) : (
        <Deck count={list.length}>
          {list.map((c) => <BigCard key={c.id} c={c} today={today} />)}
        </Deck>
      )}
    </div>
  );
}
