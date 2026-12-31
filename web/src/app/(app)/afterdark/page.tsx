import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'AFTER DARK' };

type Row = { id: string; status: string; is_match: boolean | null; created_at: string; other_id: string; other_name: string; invited_me: boolean | null; my_card: string | null };

const LABEL: Record<string, string> = { invited: 'Invitación', declined: 'Ahora no', ready: 'Cartas listas', revealed: 'En juego', done: 'Completada', cancelled: 'Terminada' };

export default async function AfterDarkPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const me = await requireProfile('/afterdark');
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data, error: e } = await supabase.rpc('ad_my_games');
  const games = (data ?? []) as Row[];
  const pending = games.filter((g) => g.status === 'invited' && g.invited_me);
  const rest = games.filter((g) => !pending.includes(g));

  return (
    <div className="adwrap">
      <div className="ad ad-list">
        <header className="ad-top"><span className="ad-brand">VAYRO <b>AFTER DARK</b></span></header>
        <h1 className="ad-h">Your night. Your rules.</h1>
        <p className="ad-p2">Un juego de cartas para dos personas que acaban de intercambiar sus tarjetas. Cada uno recibe una carta al azar; si coinciden, <b>AFTER DARK MATCH</b>. Si no, una experiencia combinada. Todo voluntario.</p>
        {error && <p className="notice bad" style={{ marginTop: 14 }}>{error}</p>}
        {e && <p className="notice warn" style={{ marginTop: 14 }}>AFTER DARK aún no está activo: falta un paso de configuración en la base de datos.</p>}

        <div className="ad-how">
          <span><b>1</b>Intercambiad tarjetas</span>
          <span><b>2</b>Invítale desde su ficha o desde Chats</span>
          <span><b>3</b>Revelad las cartas a la vez</span>
        </div>

        {pending.length > 0 && (
          <>
            <p className="ad-sec">Te han invitado</p>
            <div className="ad-rows">
              {pending.map((g) => (
                <Link key={g.id} className="ad-row hot" href={`/afterdark/${g.id}`}>
                  <span><b>{g.other_name.split(' ')[0]}</b> quiere jugar contigo</span>
                  <Icon name="chev" />
                </Link>
              ))}
            </div>
          </>
        )}

        <p className="ad-sec">Tus partidas</p>
        {rest.length === 0 ? (
          <p className="ad-p2">Aún no has jugado. Abre la ficha de alguien con quien hayas intercambiado tarjetas y pulsa «Jugar AFTER DARK».</p>
        ) : (
          <div className="ad-rows">
            {rest.map((g) => (
              <Link key={g.id} className="ad-row" href={`/afterdark/${g.id}`}>
                <span>
                  <b>{g.other_name.split(' ')[0]}</b>
                  <small>{LABEL[g.status] ?? g.status}{g.is_match ? ' · MATCH' : ''}{g.my_card ? ` · ${g.my_card}` : ''} · {new Date(g.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: me.timezone })}</small>
                </span>
                <Icon name="chev" />
              </Link>
            ))}
          </div>
        )}
        <p style={{ marginTop: 22 }}><Link className="ad-ghost" href="/recuerdos">Ver vuestros recuerdos</Link></p>
      </div>
    </div>
  );
}
