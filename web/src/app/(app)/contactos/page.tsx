import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { Submit } from '@/components/Submit';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { dayDiff, localDate, matchesQuery, relativeDay, type ContactRow } from '@/lib/contacts';
import { activeView, asView, VIEW_LABEL } from '@/lib/profile';
import { myMutuals } from '@/lib/interest';
import { acceptRequest, blockRequest, ignoreRequest } from '../actions';

export const metadata: Metadata = { title: 'Contactos' };

type Req = { id: string; kind: 'lite' | 'tap'; view: string | null; name: string; instagram: string; phone: string; message: string; created_at: string };

export default async function ContactsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireProfile('/contactos');
  const view = activeView(me);
  const q = (await searchParams).q ?? '';
  const supabase = await createClient();
  const [{ data, error }, reqs, mutualIds] = await Promise.all([
    supabase.from('contacts').select('*').order('met_on', { ascending: false }).order('created_at', { ascending: false }).limit(3000),
    supabase.from('exchange_requests').select('id,kind,view,name,instagram,phone,message,created_at').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(30),
    myMutuals(supabase),
  ]);
  if (error) throw new Error('No se pudo cargar la agenda.');
  // Cada modo ve solo su gente: Night la de la noche, Business la del trabajo.
  const all = ((data ?? []) as ContactRow[]).filter((c) => asView(c.mode) === view);
  const allReqs = (reqs.data ?? []) as Req[];
  const requests = allReqs.filter((r) => asView(r.view) === view);
  const otherReqs = allReqs.length - requests.length;
  const mutuals = view === 'night' ? all.filter((c) => c.linked_profile_id && mutualIds.has(c.linked_profile_id)) : [];
  const today = localDate(me.timezone);
  const list = all.filter((c) => matchesQuery(c, q));
  const groups: [string, ContactRow[]][] = [
    ['Esta semana', list.filter((c) => dayDiff(c.met_on, today) >= -7)],
    ['Este mes', list.filter((c) => dayDiff(c.met_on, today) < -7 && dayDiff(c.met_on, today) >= -31)],
    ['Antes', list.filter((c) => dayDiff(c.met_on, today) < -31)],
  ];
  const night = view === 'night';

  return (
    <div className="wrap page" style={{ maxWidth: 820 }}>
      <div className="ph">
        <div>
          <h1>{night ? 'Personas' : 'Contactos'}</h1>
          <p>{night ? 'La gente que has conocido saliendo.' : 'La gente que has conocido trabajando.'} {all.length > 0 && <span className="mute">· {all.length}</span>}</p>
        </div>
        <Link className="btn sec sm" href="/contactos/nuevo"><Icon name="plus" />Añadir</Link>
      </div>

      {requests.length > 0 && (
        <section className="reqs" aria-label="Solicitudes">
          <p className="sec-t" style={{ marginTop: 0 }}>Quieren intercambiar contigo · {requests.length}</p>
          <div className="list">
            {requests.map((r) => (
              <div className="li req" key={r.id}>
                <Avatar name={r.name} />
                <span className="t">
                  <b>{r.name}</b>
                  <span>{r.kind === 'tap' ? 'Tiene Vayro · si aceptas, quedáis conectados' : [r.instagram && `@${r.instagram}`, r.phone].filter(Boolean).join(' · ') || 'Sin cuenta Vayro'}</span>
                  {r.message && <span className="reqmsg">“{r.message}”</span>}
                </span>
                <span className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
                  <form action={ignoreRequest}><input type="hidden" name="id" value={r.id} /><Submit className="icobtn" pendingText="…" aria-label="Ignorar"><Icon name="close" /></Submit></form>
                  <form action={acceptRequest}><input type="hidden" name="id" value={r.id} /><Submit className="btn acc sm" pendingText="…">Aceptar</Submit></form>
                </span>
              </div>
            ))}
          </div>
          <details className="reqblock">
            <summary className="small mute">¿Alguien que no quieres? Bloquéale</summary>
            <div className="row" style={{ marginTop: 8 }}>
              {requests.map((r) => (
                <form key={r.id} action={blockRequest}><input type="hidden" name="id" value={r.id} /><Submit className="btn ghost sm" pendingText="…">Bloquear a {r.name.split(' ')[0]}</Submit></form>
              ))}
            </div>
          </details>
        </section>
      )}
      {otherReqs > 0 && (
        <p className="small mute" style={{ marginBottom: 14 }}>
          Tienes {otherReqs} solicitud{otherReqs === 1 ? '' : 'es'} en modo {VIEW_LABEL[night ? 'business' : 'night']}. Cambia de modo arriba para verla{otherReqs === 1 ? '' : 's'}.
        </p>
      )}

      {mutuals.length > 0 && (
        <section className="mutuals" aria-label="Interés mutuo">
          <p className="sec-t" style={{ marginTop: 0 }}><Icon name="heart" size={15} /> Interés mutuo · {mutuals.length}</p>
          <div className="faces">
            {mutuals.map((c) => (
              <Link key={c.id} href={`/contactos/${c.id}`} className="face">
                <Avatar name={c.name} size="md" />
                <span>{c.name.split(' ')[0]}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {all.length === 0 ? (
        <div className="empty">
          <h3>{night ? 'Aún no has conocido a nadie' : 'Tu agenda de trabajo está vacía'}</h3>
          <p>Enseña tu tarjeta o escanea la de alguien. Se guarda aquí, con el día y el sitio en que os conocisteis.</p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
            <Link className="btn acc" href="/qr"><Icon name="qr" />Mi tarjeta</Link>
            <Link className="btn sec" href="/escanear"><Icon name="scan" />Escanear</Link>
          </div>
        </div>
      ) : (
        <>
          <form className="search" action="/contactos" role="search">
            <Icon name="search" />
            <input className="in" type="search" name="q" defaultValue={q} placeholder={night ? 'Buscar por nombre, sitio o nota…' : 'Buscar por nombre, empresa, evento o nota…'} aria-label="Buscar" />
          </form>
          {list.length === 0 ? (
            <div className="empty">
              <h3>Nadie coincide con «{q}»</h3>
              <Link className="btn sec" href="/contactos">Ver todos</Link>
            </div>
          ) : (
            groups.filter(([, g]) => g.length).map(([name, g]) => (
              <div key={name}>
                <p className="grp">{name}</p>
                <div className="list">
                  {g.map((c) => {
                    const due = !night && c.reminder_on && !c.reminder_done && dayDiff(c.reminder_on, today) <= 0;
                    const sub = night
                      ? [c.place, relativeDay(c.met_on, today)]
                      : [[c.role, c.company].filter(Boolean).join(' en '), c.event || c.place, relativeDay(c.met_on, today)];
                    return (
                      <Link className="li" key={c.id} href={`/contactos/${c.id}`} style={{ textDecoration: 'none' }}>
                        <Avatar name={c.name} />
                        <span className="t"><b>{c.name}</b><span>{sub.filter(Boolean).join(' · ')}</span></span>
                        {due && <span className="tag warn" title="Pendiente"><Icon name="bell" size={14} /></span>}
                        {night && c.linked_profile_id && mutualIds.has(c.linked_profile_id) && <Icon name="heart" size={16} />}
                        <Icon name="chev" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </>
      )}
    </div>
  );
}
