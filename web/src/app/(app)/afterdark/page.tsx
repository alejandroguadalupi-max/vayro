import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { inviteToPlay } from './actions';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'AFTER DARK' };

type Row = { id: string; status: string; is_match: boolean | null; created_at: string; other_id: string; other_name: string; invited_me: boolean | null; my_card: string | null };

const LABEL: Record<string, string> = { invited: 'Invitación', declined: 'Ahora no', ready: 'Cartas listas', revealed: 'En juego', done: 'Completada', cancelled: 'Terminada' };

export default async function AfterDarkPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const me = await requireProfile('/afterdark');
  const { error } = await searchParams;
  const supabase = await createClient();
  const [{ data, error: e }, { data: conn }] = await Promise.all([supabase.rpc('ad_my_games'), supabase.rpc('my_connections')]);
  const games = (data ?? []) as Row[];
  const ids = ((conn ?? []) as { profile_id: string }[]).map((r) => r.profile_id);
  const { data: cs } = ids.length
    ? await supabase.from('contacts').select('id,name,linked_profile_id').in('linked_profile_id', ids).order('created_at', { ascending: false }).limit(24)
    : { data: [] };
  const people = (cs ?? []) as { id: string; name: string; linked_profile_id: string }[];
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

        <p className="ad-sec">¿Con quién juegas?</p>
        {people.length === 0 ? (
          <p className="ad-p2">Primero intercambia tarjetas con alguien que tenga Vayro: en cuanto los dos estéis en la agenda del otro, aparecerá aquí.</p>
        ) : (
          <div className="ad-people">
            {people.map((p) => (
              <form key={p.id} action={inviteToPlay}>
                <input type="hidden" name="other" value={p.linked_profile_id} />
                <button type="submit" className="ad-person">
                  <Avatar name={p.name} size="md" />
                  <span>{p.name.split(' ')[0]}</span>
                </button>
              </form>
            ))}
          </div>
        )}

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
          <p className="ad-p2">Aún no has jugado. Toca a alguien de arriba y le saltará la invitación en su móvil.</p>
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
