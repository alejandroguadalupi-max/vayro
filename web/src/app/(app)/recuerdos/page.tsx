import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Submit } from '@/components/Submit';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { signedUrls } from '@/lib/uploads';
import { answerPhoto, deleteMemory } from './actions';

export const metadata: Metadata = { title: 'Recuerdos' };

type M = { id: string; created_by: string; partner_id: string; title: string; note: string; photo_path: string | null; photo_ok: boolean; created_at: string };
type Who = { id: string; name: string; photo: string | null };
type Group = { key: string; title: string; sub: string; who?: Who; items: M[] };

export default async function MemoriesPage({ searchParams }: { searchParams: Promise<{ ver?: string; con?: string }> }) {
  const me = await requireProfile('/recuerdos');
  const sp = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.from('memories').select('id,created_by,partner_id,title,note,photo_path,photo_ok,created_at').order('created_at', { ascending: false }).limit(300);
  const all = (data ?? []) as M[];
  const otherOf = (m: M) => (m.created_by === me.id ? m.partner_id : m.created_by);
  const ids = [...new Set(all.map(otherOf))];
  const { data: cs } = ids.length ? await supabase.from('contacts').select('id,name,linked_profile_id,photo:card->>photoUrl').in('linked_profile_id', ids) : { data: [] };
  const who = new Map((cs ?? []).map((c) => [c.linked_profile_id as string, { id: c.id as string, name: c.name as string, photo: (c.photo as string | null) ?? null }]));

  // Lo que me piden aceptar va aparte, arriba. El resto: mis fotos y las que ya acepté.
  const pending = all.filter((m) => m.created_by !== me.id && m.photo_path && !m.photo_ok);
  const filterWho = sp.con ? [...who.entries()].find(([, w]) => w.id === sp.con)?.[0] ?? null : null;
  const list = all.filter((m) => !pending.includes(m) && (!filterWho || otherOf(m) === filterWho));
  const byPerson = sp.ver === 'persona' || !!filterWho;
  const urls = await signedUrls('memories', [...pending, ...list].map((m) => m.photo_path).filter((p): p is string => !!p));

  const tz = me.timezone;
  const dayKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  const dayTitle = (iso: string) => {
    const s = new Date(iso).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz });
    return s[0].toUpperCase() + s.slice(1);
  };
  const year = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { year: 'numeric', timeZone: tz });

  const groups: Group[] = [];
  const index = new Map<string, Group>();
  for (const m of list) {
    const o = otherOf(m);
    const key = byPerson ? o : dayKey(m.created_at);
    let g = index.get(key);
    if (!g) {
      const w = who.get(o);
      g = byPerson
        ? { key, title: w?.name ?? 'Una conexión', sub: '', who: w, items: [] }
        : { key, title: dayTitle(m.created_at), sub: year(m.created_at), items: [] };
      index.set(key, g);
      groups.push(g);
    }
    g.items.push(m);
  }
  for (const g of groups) {
    if (byPerson) g.sub = `${g.items.length} ${g.items.length === 1 ? 'recuerdo' : 'recuerdos'} · desde ${new Date(g.items[g.items.length - 1].created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: tz })}`;
    else {
      const people = [...new Set(g.items.map((m) => who.get(otherOf(m))?.name.split(' ')[0] ?? 'alguien'))];
      g.sub = `${g.sub} · con ${people.length <= 2 ? people.join(' y ') : `${people.slice(0, 2).join(', ')} y ${people.length - 2} más`}`;
    }
  }
  const photosCount = list.filter((m) => m.photo_path).length;

  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <div className="ph">
        <div>
          <h1>Recuerdos</h1>
          <p>{list.length ? `${photosCount} ${photosCount === 1 ? 'foto' : 'fotos'} con ${new Set(list.map(otherOf)).size} ${new Set(list.map(otherOf)).size === 1 ? 'persona' : 'personas'}. Solo las veis los dos.` : 'Vuestras fotos juntos. Solo las veis los dos.'}</p>
        </div>
      </div>

      {pending.length > 0 && (
        <section className="memask">
          <h2>Te piden guardar {pending.length === 1 ? 'una foto' : `${pending.length} fotos`}</h2>
          {pending.map((m) => {
            const o = who.get(otherOf(m));
            const url = m.photo_path ? urls.get(m.photo_path) : undefined;
            return (
              <article key={m.id} className="memask-i">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {url && <img src={url} alt="Foto para aceptar" />}
                <div>
                  <p><b>{o?.name.split(' ')[0] ?? 'Tu conexión'}</b> quiere guardar esta foto de los dos. Solo se guarda si la aceptas.</p>
                  <div className="row">
                    <form action={answerPhoto}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="ok" value="1" /><Submit className="btn sm acc" pendingText="…">Aceptar</Submit></form>
                    <form action={answerPhoto}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="ok" value="0" /><Submit className="btn sm ghost" pendingText="…">Rechazar</Submit></form>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {error ? (
        <div className="empty"><h3>Los recuerdos aún no están activos</h3><p>Falta un paso de configuración en la base de datos.</p></div>
      ) : all.length === 0 ? (
        <div className="empty"><h3>Aún no hay recuerdos</h3><p>Sacaos una foto juntos desde su ficha o desde el chat: se guarda aquí y en su ficha.</p></div>
      ) : (
        <>
          <div className="memtabs">
            {filterWho ? (
              <>
                <span className="memfilter">Solo con <b>{who.get(filterWho)?.name}</b></span>
                <Link href="/recuerdos?ver=persona">Ver todas</Link>
              </>
            ) : (
              <>
                <Link className={!byPerson ? 'on' : ''} href="/recuerdos">Por noche</Link>
                <Link className={byPerson ? 'on' : ''} href="/recuerdos?ver=persona">Por persona</Link>
              </>
            )}
          </div>

          {groups.map((g) => (
            <section key={g.key} className="memg">
              <header className="memg-h">
                {g.who && <Avatar name={g.who.name} photoUrl={g.who.photo} />}
                <div>
                  <h2>{g.who ? <Link href={`/contactos/${g.who.id}`}>{g.title}</Link> : g.title}</h2>
                  <small>{g.sub}</small>
                </div>
              </header>
              <div className="memgrid">
                {g.items.map((m) => {
                  const o = who.get(otherOf(m));
                  const url = m.photo_path ? urls.get(m.photo_path) : undefined;
                  const waiting = m.created_by === me.id && m.photo_path && !m.photo_ok;
                  return (
                    <figure key={m.id} className={`memt${url ? '' : ' txt'}`}>
                      {url ? (
                        <a href={url} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt={`Foto con ${o?.name ?? 'una conexión'}`} loading="lazy" />
                        </a>
                      ) : (
                        <p>{m.note || m.title || 'Recuerdo'}</p>
                      )}
                      {waiting && <span className="memt-wait">Pendiente</span>}
                      <figcaption>
                        <span>{byPerson ? new Date(m.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: tz }) : o?.name.split(' ')[0] ?? ''}</span>
                        <details className="memt-more">
                          <summary aria-label="Opciones">⋯</summary>
                          <form action={deleteMemory}>
                            <input type="hidden" name="id" value={m.id} />
                            <Submit className="btn sm bad" pendingText="Borrando…">Borrar para los dos</Submit>
                          </form>
                        </details>
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
