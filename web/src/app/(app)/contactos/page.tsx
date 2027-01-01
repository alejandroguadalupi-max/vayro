import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { MatchMark } from '@/components/LikeButton';
import { Icon } from '@/components/Icon';
import { Submit } from '@/components/Submit';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { myLikes } from '@/lib/likes';
import { signedUrls } from '@/lib/uploads';
import { dayDiff, localDate, normText, relativeDay, type ContactRow } from '@/lib/contacts';
import { acceptRequest, blockRequest, ignoreRequest } from '../actions';

export const metadata: Metadata = { title: 'Contactos' };

type Req = { id: string; kind: 'lite' | 'tap'; view: string | null; name: string; instagram: string; phone: string; message: string; created_at: string };

type Li = Pick<ContactRow, 'id' | 'name' | 'met_on' | 'note' | 'linked_profile_id'> & { photo: string | null };

export default async function ContactsPage({ searchParams }: { searchParams: Promise<{ q?: string; bloqueado?: string }> }) {
  const me = await requireProfile('/contactos');
  const sp = await searchParams;
  const q = sp.q ?? '';
  const supabase = await createClient();
  const [{ data, error }, reqs, likes, mems] = await Promise.all([
    // Solo lo que pinta la lista: sin la tarjeta entera de cada persona (pesa mucho con cientos).
    supabase.from('contacts').select('id,name,met_on,note,linked_profile_id,photo:card->>photoUrl').order('met_on', { ascending: false }).order('created_at', { ascending: false }).limit(3000),
    supabase.from('exchange_requests').select('id,kind,view,name,instagram,phone,message,created_at').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(30),
    myLikes(supabase),
    // La última foto juntos con cada persona: sale como segundo círculo al lado de su foto.
    supabase.from('memories').select('created_by,partner_id,photo_path,photo_ok').not('photo_path', 'is', null).order('created_at', { ascending: false }).limit(600),
  ]);
  const duoPath = new Map<string, string>();
  for (const m of (mems.data ?? []) as { created_by: string; partner_id: string; photo_path: string; photo_ok: boolean }[]) {
    const other = m.created_by === me.id ? m.partner_id : m.created_by;
    if (!duoPath.has(other) && (m.created_by === me.id || m.photo_ok)) duoPath.set(other, m.photo_path);
  }
  const duoUrls = await signedUrls('memories', [...duoPath.values()].slice(0, 150));
  const duo = (c: Li) => (c.linked_profile_id && duoPath.has(c.linked_profile_id) ? duoUrls.get(duoPath.get(c.linked_profile_id)!) ?? null : null);
  const heart = (c: Li) => {
    const l = c.linked_profile_id ? likes.get(c.linked_profile_id) : undefined;
    return l ? (l.mutual ? <> <MatchMark size={12} /></> : <span className="liked-dot" aria-label="Te gusta" />) : null;
  };
  if (error) throw new Error('No se pudo cargar la agenda.');
  const all = (data ?? []) as Li[];
  const requests = (reqs.data ?? []) as Req[];
  const today = localDate(me.timezone);
  const nq = normText(q.trim());
  const list = nq ? all.filter((c) => normText(`${c.name} ${c.note}`).includes(nq)) : all;
  const groups: [string, Li[]][] = [
    ['Esta semana', list.filter((c) => dayDiff(c.met_on, today) >= -7)],
    ['Este mes', list.filter((c) => dayDiff(c.met_on, today) < -7 && dayDiff(c.met_on, today) >= -31)],
    ['Antes', list.filter((c) => dayDiff(c.met_on, today) < -31)],
  ];

  return (
    <div className="wrap page" style={{ maxWidth: 820 }}>
      <div className="ph">
        <div>
          <h1>Personas</h1>
          <p>La gente que has conocido saliendo. {all.length > 0 && <span className="mute">· {all.length}</span>}</p>
        </div>
        <Link className="btn sec sm" href="/escanear"><Icon name="scan" />Escanear</Link>
      </div>

      {sp.bloqueado === '1' && <p className="notice" style={{ marginBottom: 14 }}>Bloqueado. No volverá a aparecer ni podrá enviarte su tarjeta. Puedes desbloquear en Ajustes.</p>}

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
      {all.length === 0 ? (
        <div className="empty">
          <h3>Aún no has conocido a nadie</h3>
          <p>Enseña tu tarjeta o escanea la de alguien y aparecerá aquí.</p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
            <Link className="btn acc" href="/qr"><Icon name="qr" />Mi tarjeta</Link>
            <Link className="btn sec" href="/escanear"><Icon name="scan" />Escanear</Link>
          </div>
        </div>
      ) : (
        <>
          <form className="search" action="/contactos" role="search">
            <Icon name="search" />
            <input className="in" type="search" name="q" defaultValue={q} placeholder="Buscar por nombre o nota…" aria-label="Buscar" />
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
                    return (
                      <Link className="li" key={c.id} href={`/contactos/${c.id}`} style={{ textDecoration: 'none' }}>
                        {duo(c) ? (
                          <span className="pair sm">
                            <Avatar name={c.name} photoUrl={c.photo ?? null} />
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <span className="pair-b"><img src={duo(c)!} alt="" /></span>
                          </span>
                        ) : (
                          <Avatar name={c.name} photoUrl={c.photo ?? null} />
                        )}
                        <span className="t"><b>{c.name}{heart(c)}</b><span>{relativeDay(c.met_on, today)}</span></span>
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
