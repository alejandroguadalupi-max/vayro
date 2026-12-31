import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { dayDiff, localDate, matchesQuery, relativeDay, STATUS_LABEL, STATUSES, type ContactRow, type ContactStatus } from '@/lib/contacts';
import { AddCategory } from './AddCategory';
import { MiniCard } from '@/components/ContactCard';
import { myMutuals } from '@/lib/interest';

export const metadata: Metadata = { title: 'Contactos' };

type SP = { q?: string; cat?: string; estado?: string; evento?: string; orden?: string; vista?: string };

function qs(sp: SP, patch: Partial<SP>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `/contactos?${s}` : '/contactos';
}

export default async function ContactsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireProfile('/contactos');
  const sp = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.from('contacts').select('*').order('met_on', { ascending: false }).order('created_at', { ascending: false }).limit(5000);
  if (error) throw new Error('No se pudo cargar la agenda.');
  const all = (data ?? []) as ContactRow[];
  const mutualIds = await myMutuals(supabase);
  const mutuals = all.filter((c) => c.linked_profile_id && mutualIds.has(c.linked_profile_id));
  const today = localDate(me.timezone);
  const events = [...new Set(all.map((c) => c.event).filter(Boolean))];

  let list = all.filter(
    (c) =>
      (!sp.cat || c.category === sp.cat) &&
      (!sp.estado || c.status === sp.estado) &&
      (!sp.evento || c.event === sp.evento) &&
      matchesQuery(c, sp.q ?? ''),
  );
  if (sp.orden === 'az') list = [...list].sort((a, b) => a.name.localeCompare(b.name, 'es'));

  const groups: [string, ContactRow[]][] =
    sp.orden === 'az'
      ? [['', list]]
      : [
          ['Esta semana', list.filter((c) => dayDiff(c.met_on, today) >= -7)],
          ['Este mes', list.filter((c) => dayDiff(c.met_on, today) < -7 && dayDiff(c.met_on, today) >= -31)],
          ['Antes', list.filter((c) => dayDiff(c.met_on, today) < -31)],
        ];
  const filtered = !!(sp.q || sp.cat || sp.estado || sp.evento);
  const asList = sp.vista === 'lista';
  const cats = [...me.categories, ...new Set(list.map((c) => c.category).filter((c) => !me.categories.includes(c)))];
  const byCat = cats.map((cat) => [cat, list.filter((c) => c.category === cat)] as const).filter(([, g]) => g.length);
  const exportHref = `/contactos/exportar${qs(sp, {}).replace('/contactos', '')}`;

  return (
    <div className="wrap page">
      <div className="ph">
        <div>
          <h1>Contactos</h1>
          <p>Las tarjetas de la gente que conoces, ordenadas por cómo la conociste.</p>
        </div>
        <div className="row">
          {all.length > 0 && <a className="btn sec" href={exportHref}><Icon name="dl" />CSV</a>}
        </div>
      </div>

      {mutuals.length > 0 && (
        <section className="mutuals" aria-label="Interés mutuo">
          <p className="sec-t" style={{ marginTop: 0 }}><Icon name="heart" size={15} /> Interés mutuo · {mutuals.length}</p>
          <div className="mutuals-row">
            {mutuals.map((c) => (
              <Link key={c.id} href={`/contactos/${c.id}`} className="mutual-chip">
                <Avatar name={c.name} />
                <span>{c.name.split(' ')[0]}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {all.length === 0 ? (
        <div className="empty">
          <h3>Tu agenda está vacía</h3>
          <p>Toca la funda de alguien con tu móvil, o usa <b>Escanear</b> en la barra de abajo, y guarda su tarjeta. Aparecerá aquí, en la categoría de cómo la conociste.</p>
        </div>
      ) : (
        <>
          <div className="cbar">
            <div className="row">
              <div className="seg" role="group" aria-label="Vista">
                <Link className={!asList ? 'on' : ''} href={qs(sp, { vista: undefined })} aria-pressed={!asList}><Icon name="cards" size={16} />Tarjetas</Link>
                <Link className={asList ? 'on' : ''} href={qs(sp, { vista: 'lista' })} aria-pressed={asList}><Icon name="list" size={16} />Lista</Link>
              </div>
            </div>
            <form className="search" action="/contactos" role="search">
              <Icon name="search" />
              <input className="in" type="search" name="q" defaultValue={sp.q} placeholder="Buscar en nombres, notas, lugares, eventos…" aria-label="Buscar contactos" />
              {sp.cat && <input type="hidden" name="cat" value={sp.cat} />}
              {sp.estado && <input type="hidden" name="estado" value={sp.estado} />}
              {sp.evento && <input type="hidden" name="evento" value={sp.evento} />}
              {sp.orden && <input type="hidden" name="orden" value={sp.orden} />}
              {sp.vista && <input type="hidden" name="vista" value={sp.vista} />}
            </form>
            <div className="scroll">
              <div className="chips">
                <Link className={`chip ${!sp.cat ? 'on' : ''}`} href={qs(sp, { cat: undefined })} style={{ textDecoration: 'none' }}>Todas</Link>
                {me.categories.map((c) => (
                  <Link key={c} className={`chip ${sp.cat === c ? 'on' : ''}`} href={qs(sp, { cat: c })} style={{ textDecoration: 'none' }}>
                    {c} <span style={{ opacity: 0.6 }}>{all.filter((x) => x.category === c).length}</span>
                  </Link>
                ))}
                <AddCategory />
              </div>
            </div>
            {asList && <form className="row" action="/contactos">
              <input type="hidden" name="vista" value="lista" />
              {sp.q && <input type="hidden" name="q" value={sp.q} />}
              {sp.cat && <input type="hidden" name="cat" value={sp.cat} />}
              <select className="in" style={{ width: 'auto' }} name="estado" defaultValue={sp.estado ?? ''} aria-label="Estado">
                <option value="">Todos los estados</option>
                {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
              <select className="in" style={{ width: 'auto' }} name="evento" defaultValue={sp.evento ?? ''} aria-label="Evento">
                <option value="">Todos los eventos</option>
                {events.map((e) => <option key={e} value={e}>{e}</option>)}
              </select>
              <select className="in" style={{ width: 'auto' }} name="orden" defaultValue={sp.orden ?? ''} aria-label="Orden">
                <option value="">Recientes</option>
                <option value="az">A–Z</option>
              </select>
              <button className="btn sec sm" type="submit">Aplicar</button>
              {filtered && <Link className="btn ghost sm" href="/contactos?vista=lista">Quitar filtros</Link>}
            </form>}
          </div>

          {list.length === 0 ? (
            <div className="empty">
              <h3>Nadie coincide{sp.q ? ` con «${sp.q}»` : ''}</h3>
              <p>Prueba con una palabra de la nota, el lugar o el evento.</p>
              <Link className="btn sec" href="/contactos">Quitar filtros</Link>
            </div>
          ) : !asList ? (
            <>
              {byCat.map(([cat, g]) => (
                <section key={cat} className="catrow">
                  <div className="row between">
                    <h3>{cat} <span className="mute" style={{ fontWeight: 500 }}>{g.length}</span></h3>
                    <Link className="btn ghost sm" href={`/contactos/tarjetas?cat=${encodeURIComponent(cat)}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ''}`}>Deslizar <Icon name="chev" /></Link>
                  </div>
                  <div className="cardrail">
                    {g.map((c) => <MiniCard key={c.id} c={c} today={today} />)}
                  </div>
                </section>
              ))}
            </>
          ) : (
            <>
              <p className="small mute">{list.length} contacto{list.length === 1 ? '' : 's'}</p>
              {groups.filter(([, g]) => g.length).map(([name, g]) => (
                <div key={name || 'all'}>
                  {name && <p className="grp">{name}</p>}
                  <div className="list" style={name ? undefined : { marginTop: 8 }}>
                    {g.map((c) => {
                      const due = c.reminder_on && !c.reminder_done && dayDiff(c.reminder_on, today) <= 0;
                      const st = c.status as ContactStatus;
                      return (
                        <Link className="li" key={c.id} href={`/contactos/${c.id}`} style={{ textDecoration: 'none' }}>
                          <Avatar name={c.name} />
                          <span className="t"><b>{c.name}</b><span>{[c.category, c.event || c.place, relativeDay(c.met_on, today)].filter(Boolean).join(' · ')}</span></span>
                          {due && <span className="tag warn" title="Recordatorio pendiente"><Icon name="bell" size={14} /></span>}
                          <span className={`tag ${st === 'seguimiento' ? 'warn' : st === 'hecho' ? 'ok' : st === 'hablando' ? 'acc' : ''}`}>{STATUS_LABEL[st]}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
