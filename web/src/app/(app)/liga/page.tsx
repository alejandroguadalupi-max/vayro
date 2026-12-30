import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { activeView } from '@/lib/profile';
import { CreateLeagueForm, JoinLeagueForm } from './Forms';

export const metadata: Metadata = { title: 'Liga Night' };

type Mine = { league_id: string; leagues: { id: string; name: string; code: string } | null };

export default async function LeaguesPage({ searchParams }: { searchParams: Promise<{ unirse?: string }> }) {
  const sp = await searchParams;
  const code = (sp.unirse ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const me = await requireProfile(code ? `/liga?unirse=${code}` : '/liga');
  const supabase = await createClient();
  const { data } = await supabase.from('league_members').select('league_id, leagues(id,name,code)').order('joined_at', { ascending: false });
  const mine = ((data ?? []) as unknown as Mine[]).filter((m) => m.leagues);
  const night = activeView(me) === 'night';

  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <div className="ph">
        <div>
          <h1>Liga Night</h1>
          <p>Pique sano con tus amigos: quién conoce a más gente nueva cuando sale.</p>
        </div>
      </div>

      {code && (
        <div className="card" style={{ marginBottom: 16, borderColor: 'var(--rose)' }}>
          <h3>Te han invitado a una liga</h3>
          <p className="small mute" style={{ marginTop: 6 }}>Al unirte, los demás verán tu total de puntos. Nunca a quién has conocido.</p>
          <div style={{ marginTop: 12 }}><JoinLeagueForm code={code} /></div>
        </div>
      )}

      {mine.length > 0 && (
        <>
          <p className="sec-t" style={{ marginTop: 0 }}>Tus ligas</p>
          <div className="list">
            {mine.map((m) => (
              <Link className="li" key={m.league_id} href={`/liga/${m.league_id}`} style={{ textDecoration: 'none' }}>
                <span className="lgico"><Icon name="trophy" /></span>
                <span className="t"><b>{m.leagues!.name}</b><span>Código {m.leagues!.code}</span></span>
                <Icon name="chev" />
              </Link>
            ))}
          </div>
        </>
      )}

      <div className="card nightcard" style={{ marginTop: 18 }}>
        <h3>Cómo se puntúa</h3>
        <ul className="small" style={{ margin: '10px 0 0', paddingLeft: 18, display: 'grid', gap: 6 }}>
          <li><b>1 punto</b> por cada persona nueva que guardas en modo <b>Night</b>, tras tocar su funda, escanear su QR o aceptar su tarjeta.</li>
          <li>Las añadidas a mano o desde un enlace no cuentan: hay que haberse visto en persona.</li>
          <li>Se desempata por noches distintas en las que has conocido a alguien.</li>
          <li>Solo se comparten totales. Nadie de la liga ve a quién has conocido, y puedes salir cuando quieras.</li>
        </ul>
        {!night && <p className="small" style={{ marginTop: 12, opacity: 0.85 }}>Ahora estás en otro modo. Cuando salgas, pon <Link href="/modos">Night</Link> o prográmalo para los fines de semana.</p>}
      </div>

      <div className="grid2" style={{ marginTop: 18, alignItems: 'start' }}>
        <div className="card"><h3>Crear una liga</h3><p className="small mute">Te damos un código para pasárselo a tus amigos.</p><div style={{ marginTop: 12 }}><CreateLeagueForm /></div></div>
        {!code && <div className="card"><h3>Unirme con un código</h3><p className="small mute">Pídeselo a quien creó la liga.</p><div style={{ marginTop: 12 }}><JoinLeagueForm code="" /></div></div>}
      </div>
    </div>
  );
}
