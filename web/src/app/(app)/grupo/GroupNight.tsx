'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { Avatar } from '@/components/Avatar';
import { Confirm } from '@/components/Confirm';
import { Icon } from '@/components/Icon';
import { fitJpeg } from '@/lib/image';
import { norm } from '@/lib/geo';
import { nightPhrase, partyLabel } from '@/lib/plans';
import { groupDelete, groupFeed, groupSend, groupVote, type Post } from './actions';

export type Member = { profile_id: string; name: string; photo_url: string | null; ig: string | null; venue_id: string | null; venue: string | null; going: boolean; me: boolean };
export type GState = { joined: boolean; moment_at: string | null; moment_open: boolean };
type Opt = { id: string; name: string };

const POLL_MS = 4000;
const WINDOW_MS = 15 * 60_000;

/**
 * Una noche del grupo: cada uno dice si sale y a dónde. Solo los que salen entran en el chat
 * y las fotos de esa noche, y reciben el aviso de la foto de grupo sorpresa.
 */
export function GroupNight({
  league, code, name, night, today, week, memory, open, tz, members: initial, state, posts: first, venues, myPlan, focusPhoto,
}: {
  league: string; code: string; name: string; night: string; today: string; week: string[]; memory: boolean; open: boolean; tz: string;
  members: Member[]; state: GState; posts: Post[]; venues: Opt[]; myPlan: string | null; focusPhoto: boolean;
}) {
  const router = useRouter();
  const [members, setMembers] = useState(initial);
  const [err, setErr] = useState('');
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const me = members.find((m) => m.me);
  const going = members.filter((m) => m.going);
  const quiet = members.filter((m) => !m.going);
  const phrase = nightPhrase(night, today);
  const joined = !!me?.going;

  const vote = (venue: Opt | null) => {
    setErr('');
    setPicking(false);
    const before = members;
    setMembers((ms) => ms.map((m) => (m.me ? { ...m, going: !!venue, venue_id: venue?.id ?? null, venue: venue?.name ?? null } : m)));
    start(async () => {
      const r = await groupVote(league, night, venue?.id ?? null);
      if (!r.ok) {
        setMembers(before);
        setErr(r.error ?? 'No se pudo guardar.');
      }
      router.refresh();
    });
  };

  // A dónde va el grupo: los sitios elegidos, con quién va a cada uno.
  const spots = useMemo(() => {
    const t = new Map<string, { id: string; name: string; who: Member[] }>();
    for (const m of going) if (m.venue_id) t.set(m.venue_id, { id: m.venue_id, name: m.venue ?? '', who: [...(t.get(m.venue_id)?.who ?? []), m] });
    return [...t.values()].sort((a, b) => b.who.length - a.who.length);
  }, [going]);

  return (
    <div className="gn">
      {memory && week.some((d) => d >= today) ? (
        <Link href={`/grupo?g=${code}`} className="gn-back"><Icon name="back" size={16} />Volver a esta semana</Link>
      ) : (
        <div className="so-days" role="tablist" aria-label="Noche">
          {week.map((d) => d < today && d !== night ? (
            <Link key={d} href={`/grupo?g=${code}&n=${d}`} role="tab" aria-selected={false} className="past" replace scroll={false}>
              <b>{partyLabel(d, today).day}</b><small>Acabó</small>
            </Link>
          ) : (
            <Link key={d} href={`/grupo?g=${code}&n=${d}`} role="tab" aria-selected={d === night} className={`${d === night ? 'on' : ''}${d < today ? ' past' : ''}`} replace scroll={false}>
              <b>{partyLabel(d, today).day}</b><small>{d < today ? 'Acabó' : partyLabel(d, today).sub}</small>
            </Link>
          ))}
        </div>
      )}

      {memory ? (
        <div className="gn-mem-h">
          <small>Recuerdo</small>
          <b>{longDay(night)}</b>
          {spots.length > 0 && <span>{spots.map((s) => s.name).join(' · ')}</span>}
        </div>
      ) : joined && !picking ? (
        <div className="gn-me on">
          <span className="gn-me-t"><small>{Cap(phrase)} sales a</small><b>{me?.venue}</b></span>
          <span className="gn-me-a">
            <button type="button" onClick={() => setPicking(true)} disabled={pending}>Cambiar</button>
            <button type="button" onClick={() => setAsking(true)} disabled={pending}>No salgo</button>
          </span>
        </div>
      ) : open ? (
        <Picker
          phrase={phrase}
          spots={spots}
          venues={venues}
          myPlan={myPlan}
          pending={pending}
          onPick={vote}
          onCancel={joined ? () => setPicking(false) : null}
        />
      ) : null}
      {err && <p className="plerr" role="alert">{err}</p>}

      <section className="gn-crew" aria-label="Quién sale">
        <ul>
          {[...going, ...quiet].map((m) => (
            <li key={m.profile_id} className={m.going ? 'on' : ''}>
              <span className="gn-ring"><Avatar name={m.name} photoUrl={m.photo_url} size="md" /></span>
              <b>{m.me ? 'Tú' : m.name}</b>
              <small>{m.going ? m.venue : 'Sin decir'}</small>
            </li>
          ))}
        </ul>
        <p className="gn-crew-k">
          {going.length === 0 ? `Nadie del grupo ha dicho aún si sale ${phrase}.` : `${going.length} ${going.length === 1 ? 'sale' : 'salen'} ${phrase}${spots.length > 1 ? `, en ${spots.length} sitios` : ''}`}
        </p>
      </section>

      {asking && (
        <Confirm
          title={`¿Ya no sales ${phrase}?`}
          text="Se quitará tu plan también en Salir y dejarás de ver el chat y las fotos de esta noche."
          action="No salgo"
          onOk={() => vote(null)}
          onClose={() => setAsking(false)}
        />
      )}

      {joined ? (
        <Thread
          key={`${league}:${night}`}
          league={league}
          name={name}
          night={night}
          tz={tz}
          open={open}
          memory={memory}
          tonight={night === today}
          state={state}
          first={first}
          focusPhoto={focusPhoto}
          crew={going.length}
        />
      ) : (
        <div className="gn-lock">
          <Icon name="lock" size={20} />
          <b>{memory ? 'No saliste esta noche' : 'El chat de la noche es para los que salen'}</b>
          <p>{memory ? 'Solo ven las fotos y el chat quienes salieron.' : 'Di a dónde vas y entras en el chat, las fotos y la foto de grupo sorpresa.'}</p>
        </div>
      )}
    </div>
  );
}

const Cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const longDay = (d: string) => Cap(new Date(`${d}T12:00:00Z`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }));

/** Elegir a dónde vas: primero a donde va el grupo y tu plan de Salir, luego buscar. */
function Picker({ phrase, spots, venues, myPlan, pending, onPick, onCancel }: {
  phrase: string; spots: { id: string; name: string; who: Member[] }[]; venues: Opt[]; myPlan: string | null; pending: boolean;
  onPick: (v: Opt) => void; onCancel: (() => void) | null;
}) {
  const [q, setQ] = useState('');
  const plan = myPlan ? venues.find((v) => v.id === myPlan) ?? null : null;
  const hits = useMemo(() => {
    const n = norm(q);
    if (!n) return [];
    return venues.filter((v) => norm(v.name).includes(n)).sort((a, b) => Number(!norm(b.name).startsWith(n)) - Number(!norm(a.name).startsWith(n))).slice(0, 6);
  }, [q, venues]);
  const quick = [...spots.map((s) => ({ id: s.id, name: s.name, n: s.who.length })), ...(plan && !spots.some((s) => s.id === plan.id) ? [{ ...plan, n: 0 }] : [])];
  return (
    <div className="gn-pick">
      <div className="gn-pick-h">
        <b>¿Sales {phrase}?</b>
        <small>Di a dónde vas. Solo los que salen entran en el chat y las fotos de la noche.</small>
      </div>
      {quick.length > 0 && (
        <div className="gn-chips">
          {quick.map((v) => (
            <button key={v.id} type="button" onClick={() => onPick(v)} disabled={pending}>
              {v.name}{v.n > 0 && <i>{v.n}</i>}
            </button>
          ))}
        </div>
      )}
      <div className="so-search gn-search">
        <Icon name="search" size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar el sitio" aria-label="Buscar el sitio al que vas" autoComplete="off" enterKeyHint="search" />
      </div>
      {hits.length > 0 && (
        <ul className="gn-hits">
          {hits.map((v) => (
            <li key={v.id}><button type="button" onClick={() => onPick(v)} disabled={pending}><Icon name="pin" size={15} />{v.name}</button></li>
          ))}
        </ul>
      )}
      {q.trim().length > 1 && hits.length === 0 && <p className="so-foot">No está en la lista. Búscalo en Salir y apúntate allí primero.</p>}
      {onCancel && <button type="button" className="gn-cancel" onClick={onCancel}>Cancelar</button>}
    </div>
  );
}

/** El chat de la noche: mensajes, fotos y la foto de grupo sorpresa. */
function Thread({ league, name, night, tz, open, memory, tonight, state, first, focusPhoto, crew }: {
  league: string; name: string; night: string; tz: string; open: boolean; memory: boolean; tonight: boolean; state: GState; first: Post[]; focusPhoto: boolean; crew: number;
}) {
  const [posts, setPosts] = useState<Post[]>(first);
  const [text, setText] = useState('');
  const [file, setFile] = useState<{ blob: Blob; url: string; moment: boolean } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<string | null>(null);
  const [full, setFull] = useState(focusPhoto);
  const [del, setDel] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const endRef = useRef<HTMLDivElement>(null);
  const last = posts[posts.length - 1]?.at ?? null;

  const momentAt = state.moment_at ? new Date(state.moment_at).getTime() : null;
  const left = momentAt ? momentAt + WINDOW_MS - now : 0;
  const momentOpen = state.moment_open && left > 0;

  const refresh = useCallback(async () => {
    const more = await groupFeed(league, night, last);
    if (more?.length) setPosts((ps) => [...ps, ...more.filter((m) => !ps.some((p) => p.id === m.id))]);
  }, [league, night, last]);

  useEffect(() => {
    if (!open) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, POLL_MS);
    return () => window.clearInterval(t);
  }, [refresh, open]);

  useEffect(() => {
    if (!momentOpen) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [momentOpen]);

  // Al abrir el chat y al llegar mensajes nuevos, baja hasta el último.
  useEffect(() => {
    if (full) endRef.current?.scrollIntoView({ block: 'end' });
  }, [full, posts.length]);

  // Con el chat abierto a pantalla completa, la página de detrás no se mueve.
  useEffect(() => {
    if (!full) return;
    const o = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = o;
    };
  }, [full]);


  const choose = async (f: File | undefined, moment: boolean) => {
    if (!f) return;
    setErr('');
    try {
      const blob = await fitJpeg(f);
      setFull(true);
      setFile((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return { blob, url: URL.createObjectURL(blob), moment };
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo leer la foto.');
    }
  };

  const send = async () => {
    if (busy || (!text.trim() && !file)) return;
    setBusy(true);
    setErr('');
    const fd = new FormData();
    fd.set('league', league);
    fd.set('night', night);
    fd.set('body', text.trim());
    if (file) {
      fd.set('photo', new File([file.blob], 'foto.jpg', { type: 'image/jpeg' }));
      if (file.moment && momentOpen) fd.set('moment', '1');
    }
    const r = await groupSend(fd);
    setBusy(false);
    if (!r.ok) return setErr(r.error ?? 'No se pudo enviar.');
    setText('');
    if (file) URL.revokeObjectURL(file.url);
    setFile(null);
    navigator.vibrate?.(12);
    await refresh();
  };

  const remove = async (id: string) => {
    setDel(null);
    setPosts((ps) => ps.filter((p) => p.id !== id));
    await groupDelete(id);
  };

  const time = (iso: string) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: tz });
  const moments = posts.filter((p) => p.moment && p.photo);
  const photos = posts.filter((p) => p.photo);

  const lastPost = posts[posts.length - 1];
  const faces = [...new Map(posts.map((p) => [p.profile_id, p])).values()].slice(-4);
  const banner = momentOpen ? (
    <div className="gt-now">
      <span className="gt-now-t"><small>Foto de grupo</small><b>Ahora · quedan {mmss(left)}</b><span>Juntaos todos y sacadla antes de que acabe el tiempo.</span></span>
      <label className="gt-now-b">
        <Icon name="camera" size={18} />Sacar foto
        <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { choose(e.target.files?.[0], true); e.target.value = ''; }} />
      </label>
    </div>
  ) : null;

  return (
    <section className="gt" aria-label="Chat de la noche">
      {banner}
      <button type="button" className="gc-card" onClick={() => setFull(true)}>
        <span className="gc-card-ic"><Icon name="chat" size={20} /></span>
        <span className="gc-card-t">
          <b>Chat de la noche</b>
          <small>{lastPost ? `${lastPost.mine ? 'Tú' : lastPost.name}: ${lastPost.body || (lastPost.moment ? 'Foto de grupo' : 'Foto')}` : 'Aún no hay mensajes. Escribid el primero.'}</small>
        </span>
        {faces.length > 0 && <span className="gc-card-f" aria-hidden>{faces.map((p) => <Avatar key={p.profile_id} name={p.name} photoUrl={p.avatar} />)}</span>}
        <Icon name="chev" size={16} />
      </button>
      {!state.moment_at && (tonight || !memory) && open && crew >= 1 && (
        <p className="gt-hint"><Icon name="clock" size={15} /><span>A una hora sorpresa de la noche os llegará el aviso para la <b>foto de grupo</b>. Tendréis 15 minutos.</span></p>
      )}
      {moments.length > 0 && (
        <div className="gt-moments">
          {moments.map((p) => (
            <button key={p.id} type="button" onClick={() => setView(p.photo)} className="gt-moment">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.photo!} alt={`Foto de grupo de ${p.name}`} />
              <span>Foto de grupo · {time(p.at)}</span>
            </button>
          ))}
        </div>
      )}
      {photos.length > 0 && <p className="gt-count">{photos.length} {photos.length === 1 ? 'foto' : 'fotos'} de la noche</p>}

      {full && typeof document !== 'undefined' && createPortal(
        <div className="gc" role="dialog" aria-modal="true" aria-label={`Chat de ${name}`}>
          <header className="gc-h">
            <button type="button" className="gc-back" onClick={() => setFull(false)} aria-label="Volver"><Icon name="back" size={20} /></button>
            <span className="gc-h-t"><b>{name}</b><small>{Cap(longDay(night))}{crew > 0 ? ` · ${crew} ${crew === 1 ? 'sale' : 'salen'}` : ''}</small></span>
          </header>
          <div className="gc-body">
            {banner}
            <ol className="gt-list">
              {posts.length === 0 && <li className="gt-empty">Aún no hay mensajes. Abrid la noche: a qué hora quedáis, dónde…</li>}
              {posts.map((p, k) => {
                const prev = posts[k - 1];
                const head = !prev || prev.profile_id !== p.profile_id || new Date(p.at).getTime() - new Date(prev.at).getTime() > 10 * 60_000;
                return (
                  <li key={p.id} className={`gt-m${p.mine ? ' me' : ''}${head ? ' head' : ''}`}>
                    {!p.mine && <span className="gt-av">{head && <Avatar name={p.name} photoUrl={p.avatar} />}</span>}
                    <div className="gt-b">
                      {head && !p.mine && <small className="gt-n">{p.name}</small>}
                      {p.photo && (
                        <button type="button" className="gt-ph" onClick={() => setView(p.photo)}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.photo} alt={`Foto de ${p.name}`} loading="lazy" />
                          {p.moment && <i>Foto de grupo</i>}
                        </button>
                      )}
                      {p.body && <p>{p.body}</p>}
                      <small className="gt-t">
                        {time(p.at)}
                        {p.mine && open && <button type="button" onClick={() => setDel(p.id)} aria-label="Borrar mensaje"><Icon name="trash" size={12} /></button>}
                      </small>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div ref={endRef} />
          </div>
          {open ? (
            <div className="gc-bar">
              {file && (
                <div className="gt-prev">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={file.url} alt="Foto elegida" />
                  {file.moment && momentOpen && <i>Foto de grupo</i>}
                  <button type="button" aria-label="Quitar foto" onClick={() => { URL.revokeObjectURL(file.url); setFile(null); }}><Icon name="close" size={14} /></button>
                </div>
              )}
              {err && <p className="plerr" role="alert">{err}</p>}
              <div className="gt-in">
                <label className="gt-ib" aria-label="Mandar una foto">
                  <Icon name="image" size={20} />
                  <input type="file" accept="image/*" hidden onChange={(e) => { choose(e.target.files?.[0], false); e.target.value = ''; }} />
                </label>
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
                  placeholder="Mensaje al grupo"
                  maxLength={1000}
                  aria-label="Mensaje al grupo"
                  enterKeyHint="send"
                />
                <button type="button" className="gt-send" onClick={send} disabled={busy || (!text.trim() && !file)} aria-label="Enviar">
                  <Icon name="send" size={18} />
                </button>
              </div>
            </div>
          ) : (
            <p className="gc-closed">Esta noche ya se cerró. Queda como recuerdo para los que salisteis.</p>
          )}
        </div>,
        document.body,
      )}

      {del && <Confirm title="¿Borrar el mensaje?" text="Se borrará para todo el grupo." action="Borrar" onOk={() => remove(del)} onClose={() => setDel(null)} />}

      {view && typeof document !== 'undefined' && createPortal(
        <div className="gt-view" role="dialog" aria-label="Foto" onClick={() => setView(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={view} alt="Foto de la noche" />
          <button type="button" aria-label="Cerrar"><Icon name="close" size={20} /></button>
        </div>,
        document.body,
      )}
    </section>
  );
}

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
