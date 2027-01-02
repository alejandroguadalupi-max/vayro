'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { Avatar } from '@/components/Avatar';
import { Confirm } from '@/components/Confirm';
import { Icon } from '@/components/Icon';
import { norm } from '@/lib/geo';
import { fitJpeg } from '@/lib/image';
import { addDays, nightPhrase, partyLabel } from '@/lib/plans';
import { savePhoto } from '@/lib/save-photo';
import { createClient } from '@/lib/supabase/client';
import { groupDelete, groupFeed, groupMvp, groupSend, groupVideoSlot, groupVote, type Post } from './actions';
import { NightStory, toShots } from './NightStory';

export type Member = { profile_id: string; name: string; photo_url: string | null; ig: string | null; venue_id: string | null; venue: string | null; going: boolean; declined: boolean; me: boolean };
export type GState = { joined: boolean; moment_at: string | null; moment_open: boolean };
export type MvpRow = { candidate_id: string; votes: number; mine: boolean };
type Opt = { id: string; name: string };
type Spot = { id: string; name: string; who: Member[] };
type Msg = Post & { pending?: boolean };

const POLL_MS = 3000;
const VIDEO_MAX = 50 * 1024 * 1024;
const WINDOW_MS = 15 * 60_000;
const Cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const longDay = (d: string) => Cap(new Date(`${d}T12:00:00Z`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }));
const weekday = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('es-ES', { weekday: 'long', timeZone: 'UTC' });
const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Una noche del grupo: cada uno dice si sale y a dónde (o que no sale). Solo los que salen entran
 * en el chat, las fotos, la foto sorpresa y, cuando acaba la noche, en la votación del MVP.
 */
export function GroupNight({
  league, code, name, night, today, week, memory, open, tz, members: initial, state, posts: first, venues, myPlan, mvp, focusPhoto,
}: {
  league: string; code: string; name: string; night: string; today: string; week: string[]; memory: boolean; open: boolean; tz: string;
  members: Member[]; state: GState; posts: Post[]; venues: Opt[]; myPlan: string | null; mvp: MvpRow[]; focusPhoto: boolean;
}) {
  const router = useRouter();
  const [members, setMembers] = useState(initial);
  const [err, setErr] = useState('');
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const me = members.find((m) => m.me);
  const going = members.filter((m) => m.going);
  const phrase = nightPhrase(night, today);
  const joined = !!me?.going;
  const ended = night < today;

  const vote = (venue: Opt | null) => {
    setErr('');
    setPicking(false);
    const before = members;
    setMembers((ms) => ms.map((m) => (m.me ? { ...m, going: !!venue, declined: !venue, venue_id: venue?.id ?? null, venue: venue?.name ?? null } : m)));
    start(async () => {
      const r = await groupVote(league, night, venue?.id ?? null);
      if (!r.ok) {
        setMembers(before);
        setErr(r.error ?? 'No se pudo guardar.');
      }
      router.refresh();
    });
  };

  // A dónde va el grupo: los sitios elegidos, del que más gente tiene al que menos.
  const spots = useMemo(() => {
    const t = new Map<string, Spot>();
    for (const m of going) if (m.venue_id) t.set(m.venue_id, { id: m.venue_id, name: m.venue ?? '', who: [...(t.get(m.venue_id)?.who ?? []), m] });
    return [...t.values()].sort((a, b) => b.who.length - a.who.length);
  }, [going]);
  const declined = members.filter((m) => m.declined);
  const quiet = members.filter((m) => !m.going && !m.declined);


  return (
    <div className="gn">
      {memory && !week.includes(night) ? (
        <Link href={`/grupo?g=${code}`} className="gn-back"><Icon name="back" size={16} />Volver a esta semana</Link>
      ) : (
        <div className="so-days" role="tablist" aria-label="Noche">
          {week.map((d) => (
            <Link key={d} href={`/grupo?g=${code}&n=${d}`} role="tab" aria-selected={d === night} className={`${d === night ? 'on' : ''}${d < today ? ' past' : ''}`} replace scroll={false}>
              <b>{partyLabel(d, today).day}</b><small>{d < today ? 'Acabó' : partyLabel(d, today).sub}</small>
            </Link>
          ))}
        </div>
      )}

      {ended ? (
        <div className="gn-mem-h">
          <small>La noche del</small>
          <b>{longDay(night)}</b>
          <span>{spots.length ? spots.map((s) => s.name).join(' · ') : 'Nadie del grupo salió'} · desaparece el {weekday(addDays(night, 3))} a las 8:00</span>
        </div>
      ) : joined && !picking ? (
        <div className="gn-me on">
          <span className="gn-me-t"><small>{Cap(phrase)} sales a</small><b>{me?.venue}</b></span>
          <span className="gn-me-a">
            <button type="button" onClick={() => setPicking(true)} disabled={pending}>Cambiar</button>
            <button type="button" onClick={() => setAsking(true)} disabled={pending}>No salgo</button>
          </span>
        </div>
      ) : me?.declined && !picking ? (
        <div className="gn-me out">
          <span className="gn-me-t"><small>{Cap(phrase)}</small><b>No sales</b></span>
          <span className="gn-me-a"><button type="button" onClick={() => setPicking(true)} disabled={pending}>Al final salgo</button></span>
        </div>
      ) : open ? (
        <Picker phrase={phrase} spots={spots} venues={venues} myPlan={myPlan} pending={pending} onPick={vote} onOut={me?.declined ? null : () => vote(null)} onCancel={joined || me?.declined ? () => setPicking(false) : null} />
      ) : null}
      {err && <p className="plerr" role="alert">{err}</p>}


      {asking && (
        <Confirm
          title={`¿No sales ${phrase}?`}
          text="El grupo verá que no sales. Se quitará tu plan en Salir y dejarás de ver el chat y las fotos de esta noche."
          action="No salgo"
          onOk={() => vote(null)}
          onClose={() => setAsking(false)}
        />
      )}

      <section className="gw" aria-label="Quién sale">
        <div className="gw-h">
          <b>{ended ? 'Quién salió' : `Quién sale ${phrase}`}</b>
          <small>{going.length} de {members.length}</small>
        </div>
        {spots.length === 0 && <p className="gw-e">{ended ? 'Nadie del grupo salió.' : 'Nadie ha dicho aún a dónde va.'}</p>}
        {spots.map((sp, k) => (
          <div key={sp.id} className="gw-spot">
            <div className="gw-spot-h">
              <Icon name="pin" size={14} />
              <b>{sp.name}</b>
              <span>{sp.who.length}</span>
              {k === 0 && spots.length > 1 && <em>La mayoría</em>}
            </div>
            <ul className="gw-ppl">
              {sp.who.map((m) => (
                <li key={m.profile_id}><Avatar name={m.name} photoUrl={m.photo_url} size="md" /><small>{m.me ? 'Tú' : m.name}</small></li>
              ))}
            </ul>
          </div>
        ))}
        {(declined.length > 0 || quiet.length > 0) && (
          <div className="gw-off">
            {declined.length > 0 && (
              <div>
                <p>{ended ? 'No salieron' : 'No salen'}</p>
                <ul className="gw-ppl">{declined.map((m) => <li key={m.profile_id}><Avatar name={m.name} photoUrl={m.photo_url} /><small>{m.me ? 'Tú' : m.name}</small></li>)}</ul>
              </div>
            )}
            {quiet.length > 0 && (
              <div>
                <p>Sin decir</p>
                <ul className="gw-ppl">{quiet.map((m) => <li key={m.profile_id}><Avatar name={m.name} photoUrl={m.photo_url} /><small>{m.me ? 'Tú' : m.name}</small></li>)}</ul>
              </div>
            )}
          </div>
        )}
      </section>

      {joined && ended && <Mvp id="mvp" league={league} night={night} going={going} initial={mvp} />}

      {joined ? (
        <Thread
          key={`${league}:${night}`}
          league={league}
          code={code}
          where={spots.length > 1 ? Object.fromEntries(going.map((m) => [m.profile_id, m.venue ?? ''])) : {}}
          name={name}
          night={night}
          tz={tz}
          open={open}
          ended={ended}
          tonight={night === today}
          state={state}
          first={first}
          focusPhoto={focusPhoto}
          crew={going.length}
        />
      ) : (
        <div className="gn-lock">
          <Icon name="lock" size={20} />
          <b>{ended ? 'No saliste esta noche' : 'El chat de la noche es para los que salen'}</b>
          <p>{ended ? 'Solo ven el resumen, el chat y el MVP quienes salieron.' : 'Di a dónde vas y entras en el chat, las fotos y la foto de grupo sorpresa.'}</p>
        </div>
      )}

    </div>
  );
}

/** Elegir a dónde vas: primero a donde va el grupo y tu plan de Salir, luego buscar. También «no salgo». */
function Picker({ phrase, spots, venues, myPlan, pending, onPick, onOut, onCancel }: {
  phrase: string; spots: Spot[]; venues: Opt[]; myPlan: string | null; pending: boolean;
  onPick: (v: Opt) => void; onOut: (() => void) | null; onCancel: (() => void) | null;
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
      {q.trim().length > 1 && hits.length === 0 && <p className="so-foot">No está en la lista. Búscalo en Salir y apúntate allí: saldrá aquí también.</p>}
      <div className="gn-pick-f">
        {onOut && <button type="button" className="gn-out" onClick={onOut} disabled={pending}>No salgo {phrase}</button>}
        {onCancel && <button type="button" className="gn-cancel" onClick={onCancel}>Cancelar</button>}
      </div>
    </div>
  );
}

/** MVP de la noche: cuando acaba, los que salieron votan a quién lo petó. */
export function Mvp({ league, night, going, initial, title = 'MVP de la noche', id }: { league: string; night: string; going: Member[]; initial: MvpRow[]; title?: string; id?: string }) {
  const [rows, setRows] = useState(initial);
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();
  const mine = rows.find((r) => r.mine)?.candidate_id ?? null;
  const count = (id: string) => rows.find((r) => r.candidate_id === id)?.votes ?? 0;
  const total = rows.reduce((a, r) => a + r.votes, 0);
  const top = [...going].sort((a, b) => count(b.profile_id) - count(a.profile_id))[0];
  const leader = top && count(top.profile_id) > 0 ? top : null;
  const cands = going.filter((m) => !m.me);

  const vote = (id: string) => {
    setErr('');
    const before = rows;
    const next = id === mine ? null : id;
    setRows((rs) => {
      const out = rs.map((r) => ({ ...r })).filter((r) => {
        if (r.mine) { r.votes -= 1; r.mine = false; }
        return r.votes > 0;
      });
      if (next) {
        const r = out.find((x) => x.candidate_id === next);
        if (r) { r.votes += 1; r.mine = true; } else out.push({ candidate_id: next, votes: 1, mine: true });
      }
      return out;
    });
    start(async () => {
      const r = await groupMvp(league, night, next);
      if (!r.ok) {
        setRows(before);
        setErr(r.error ?? 'No se pudo votar.');
      }
    });
  };

  if (!cands.length) return null;
  return (
    <section className="mvp" aria-label={title} id={id}>
      <div className="mvp-h">
        <span className="mvp-ic"><Icon name="trophy" size={18} /></span>
        <span><b>{title}</b><small>{leader ? `Va ganando ${leader.me ? 'tú' : leader.name} · ${count(leader.profile_id)} ${count(leader.profile_id) === 1 ? 'voto' : 'votos'}` : mine ? 'Has votado' : '¿Quién lo petó? Vota a uno'}</small></span>
      </div>
      <ul className="mvp-l">
        {cands.map((m) => {
          const n = count(m.profile_id);
          return (
            <li key={m.profile_id}>
              <button type="button" className={mine === m.profile_id ? 'on' : ''} onClick={() => vote(m.profile_id)} disabled={pending} aria-pressed={mine === m.profile_id}>
                <span className="mvp-av">
                  <Avatar name={m.name} photoUrl={m.photo_url} size="md" />
                  {leader?.profile_id === m.profile_id && <i><Icon name="trophy" size={11} /></i>}
                </span>
                <b>{m.name}</b>
                <small>{n ? `${n} ${n === 1 ? 'voto' : 'votos'}` : mine === m.profile_id ? 'Tu voto' : ' '}</small>
                {total > 0 && <span className="mvp-bar"><i style={{ width: `${Math.round((n / total) * 100)}%` }} /></span>}
              </button>
            </li>
          );
        })}
      </ul>
      {err && <p className="plerr" role="alert">{err}</p>}
    </section>
  );
}

/** El chat de la noche: tarjeta en la página y, al tocarla, a pantalla completa. Mensajes al instante. */
function Thread({ league, code, where, name, night, tz, open, ended, tonight, state, first, focusPhoto, crew }: {
  league: string; code: string; where: Record<string, string>; name: string; night: string; tz: string; open: boolean; ended: boolean; tonight: boolean; state: GState; first: Post[]; focusPhoto: boolean; crew: number;
}) {
  const [posts, setPosts] = useState<Msg[]>(first);
  const [text, setText] = useState('');
  const [file, setFile] = useState<{ blob: Blob; url: string; moment: boolean; video: boolean; type: string } | null>(null);
  const [err, setErr] = useState('');
  const [view, setView] = useState<string | null>(null);
  const [full, setFull] = useState(focusPhoto);
  const [story, setStory] = useState(false);
  const [del, setDel] = useState<string | null>(null);
  const [seen, setSeen] = useState(first.length);
  const [now, setNow] = useState(() => Date.now());
  const endRef = useRef<HTMLDivElement>(null);
  const chan = useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null);
  const tmp = useRef(0);

  const momentAt = state.moment_at ? new Date(state.moment_at).getTime() : null;
  const left = momentAt ? momentAt + WINDOW_MS - now : 0;
  // En cuanto alguien sube la foto de grupo, se quita el aviso con la cuenta atrás.
  const momentDone = posts.some((p) => p.moment && !p.pending);
  const momentOpen = state.moment_open && left > 0 && !momentDone;
  const real = posts.filter((p) => !p.pending);
  const last = real[real.length - 1]?.at ?? null;

  // Trae lo nuevo. Al llegar mis mensajes de verdad, quita sus copias provisionales.
  const lastRef = useRef(last);
  const refreshRef = useRef(async () => {});
  useEffect(() => {
    lastRef.current = last;
    refreshRef.current = async () => {
      const more = await groupFeed(league, night, lastRef.current);
      if (!more?.length) return;
      lastRef.current = more[more.length - 1].at;
      setPosts((ps) => {
        let out = ps;
        for (const m of more) {
          if (out.some((p) => p.id === m.id)) continue;
          if (m.mine) {
            const k = out.findIndex((p) => p.pending && p.body === m.body && !!p.photo === !!m.photo);
            if (k >= 0) out = out.filter((_, j) => j !== k);
          }
          out = [...out, m];
        }
        return out;
      });
    };
  }, [league, night, last]);

  // Tiempo real: cuando alguien escribe, avisa al resto y todos lo traen al momento.
  useEffect(() => {
    if (!open) return;
    const db = createClient();
    const ch = db
      .channel(`grupo-${league}-${night}`, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'new' }, () => refreshRef.current())
      .subscribe((st) => {
        if (st === 'SUBSCRIBED') refreshRef.current();
      });
    chan.current = ch;
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshRef.current();
    }, POLL_MS);
    const vis = () => document.visibilityState === 'visible' && refreshRef.current();
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
      chan.current = null;
      db.removeChannel(ch);
    };
  }, [league, night, open]);

  useEffect(() => {
    if (!momentOpen) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [momentOpen]);

  // Al abrir el chat y al llegar mensajes nuevos, baja hasta el último.
  useEffect(() => {
    if (!full) return;
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [full, posts.length]);

  // Con el chat abierto, no salta su aviso dentro de la app.
  useEffect(() => {
    if (!full) return;
    const key = `g=${code}&n=${night}&`;
    document.documentElement.dataset.gchat = key;
    return () => {
      if (document.documentElement.dataset.gchat === key) delete document.documentElement.dataset.gchat;
    };
  }, [full, code, night]);

  // Con el chat abierto, sus avisos quedan leídos.
  useEffect(() => {
    if (!full) return;
    createClient().rpc('group_chat_seen', { p_league: league, p_night: night }).then(() => undefined, () => undefined);
  }, [full, league, night, posts.length]);

  // Con el chat a pantalla completa, la página de detrás no se mueve.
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
      const video = f.type.startsWith('video/');
      if (video && f.size > VIDEO_MAX) throw new Error('El vídeo pesa demasiado (máximo 50 MB). Prueba con uno más corto.');
      const blob = video ? f : await fitJpeg(f);
      setFull(true);
      setFile((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return { blob, url: URL.createObjectURL(blob), moment: moment && !video, video, type: video ? f.type || 'video/mp4' : 'image/jpeg' };
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo leer la foto.');
    }
  };

  // Enviar: el mensaje aparece al instante (provisional) y se confirma en segundo plano.
  const send = async () => {
    const body = text.trim();
    if (!body && !file) return;
    setErr('');
    const f = file;
    const id = `tmp-${++tmp.current}`;
    setPosts((ps) => [...ps, { id, profile_id: '', name: 'Tú', avatar: null, body, photo: f?.url ?? null, video: !!f?.video, moment: !!f?.moment && momentOpen, at: new Date().toISOString(), mine: true, pending: true }]);
    setText('');
    setFile(null);
    navigator.vibrate?.(10);
    const fd = new FormData();
    fd.set('league', league);
    fd.set('night', night);
    fd.set('body', body);
    let r: { ok: boolean; error?: string };
    if (f?.video) {
      // Los vídeos se suben directamente desde el móvil con una URL firmada.
      const slot = await groupVideoSlot(league, night, f.type);
      if (!slot.path || !slot.token) r = { ok: false, error: slot.error };
      else {
        const up = await createClient().storage.from('grupo').uploadToSignedUrl(slot.path, slot.token, f.blob, { contentType: f.type });
        if (up.error) r = { ok: false, error: 'No se pudo subir el vídeo. Prueba con uno más corto.' };
        else {
          fd.set('video', slot.path);
          r = await groupSend(fd);
        }
      }
    } else {
      if (f) {
        fd.set('photo', new File([f.blob], 'foto.jpg', { type: 'image/jpeg' }));
        if (f.moment && momentOpen) fd.set('moment', '1');
      }
      r = await groupSend(fd);
    }
    if (!r.ok) {
      setPosts((ps) => ps.filter((p) => p.id !== id));
      setText(body);
      if (f) setFile(f);
      setErr(r.error ?? 'No se pudo enviar.');
      return;
    }
    chan.current?.send({ type: 'broadcast', event: 'new', payload: {} }).catch(() => undefined);
    await refreshRef.current();
    if (f) window.setTimeout(() => URL.revokeObjectURL(f.url), 30_000);
  };

  const remove = async (id: string) => {
    setDel(null);
    setPosts((ps) => ps.filter((p) => p.id !== id));
    await groupDelete(id);
  };

  const time = (iso: string) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: tz });
  const shots = toShots(real);
  const unread = full ? 0 : posts.slice(seen).filter((p) => !p.mine).length;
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

      {ended && shots.length > 0 && (
        <button type="button" className="gs-card" onClick={() => setStory(true)}>
          <span className="gs-stack" aria-hidden>
            {shots.slice(-3).map((s) => (s.video ? <video key={s.id} src={s.url} muted playsInline preload="metadata" /> : (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={s.id} src={s.url} alt="" />
            )))}
          </span>
          <span className="gs-t"><b>Resumen de la noche</b><small>{shots.length} {shots.length === 1 ? 'recuerdo' : 'recuerdos'} · toca para verlos</small></span>
          <Icon name="play" size={18} />
        </button>
      )}

      <div className="gp">
        <button type="button" className="gp-h" onClick={() => setFull(true)}>
          <b>Chat de la noche</b>
          {unread > 0 ? <i>{unread > 99 ? '99+' : unread} nuevos</i> : <small>{crew} {crew === 1 ? 'persona' : 'personas'}</small>}
          <Icon name="chev" size={16} />
        </button>
        <button type="button" className="gp-list" onClick={() => setFull(true)} aria-label="Abrir el chat">
          {posts.length === 0 ? (
            <span className="gp-empty">Aún no hay mensajes. Abrid la noche: a qué hora quedáis, dónde…</span>
          ) : posts.slice(-3).map((p) => (
            <span key={p.id} className={`gp-m${p.mine ? ' me' : ''}`}>
              {!p.mine && <Avatar name={p.name} photoUrl={p.avatar} />}
              <span className="gp-b">
                {!p.mine && <small>{p.name}</small>}
                {p.photo && p.video ? (
                  <span className="gp-vid"><video src={p.photo} muted playsInline preload="metadata" /><Icon name="play" size={14} /></span>
                ) : p.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.photo} alt="" />
                ) : null}
                {p.body && <span>{p.body}</span>}
              </span>
            </span>
          ))}
        </button>
        {open && (
          <button type="button" className="gp-in" onClick={() => setFull(true)}>
            <Icon name="image" size={18} />
            <span>Escribe al grupo…</span>
            <span className="gp-send"><Icon name="send" size={15} /></span>
          </button>
        )}
      </div>

      {!state.moment_at && !momentDone && tonight && open && crew >= 1 && (
        <p className="gt-hint"><Icon name="clock" size={15} /><span>A una hora sorpresa de la noche os llegará el aviso para la <b>foto de grupo</b>. Tendréis 15 minutos.</span></p>
      )}

      {full && typeof document !== 'undefined' && createPortal(
        <div className="gc" role="dialog" aria-modal="true" aria-label={`Chat de ${name}`}>
          <header className="gc-h">
            <button type="button" className="gc-back" onClick={() => { setSeen(posts.length); setFull(false); }} aria-label="Volver"><Icon name="back" size={20} /></button>
            <span className="gc-h-t"><b>{name}</b><small>{longDay(night)}{crew > 0 ? ` · ${crew} ${crew === 1 ? 'sale' : 'salen'}` : ''}</small></span>
            {shots.length > 0 && <button type="button" className="gc-story" onClick={() => setStory(true)} aria-label="Ver las fotos como historias"><Icon name="image" size={18} /><span>{shots.length}</span></button>}
          </header>
          <div className="gc-body">
            {banner}
            <ol className="gt-list">
              {posts.length === 0 && <li className="gt-empty">Aún no hay mensajes. Abrid la noche: a qué hora quedáis, dónde…</li>}
              {posts.map((p, k) => {
                const prev = posts[k - 1];
                const head = !prev || prev.mine !== p.mine || prev.profile_id !== p.profile_id || new Date(p.at).getTime() - new Date(prev.at).getTime() > 10 * 60_000;
                return (
                  <li key={p.id} className={`gt-m${p.mine ? ' me' : ''}${head ? ' head' : ''}${p.pending ? ' wait' : ''}`}>
                    {!p.mine && <span className="gt-av">{head && <Avatar name={p.name} photoUrl={p.avatar} />}</span>}
                    <div className={`gt-b${p.photo && !p.body ? ' only' : ''}`}>
                      {head && !p.mine && <small className="gt-n">{p.name}{where[p.profile_id] ? <span> · {where[p.profile_id]}</span> : null}</small>}
                      {p.photo && p.video && (
                        <div className="gt-ph gt-vid">
                          <video src={p.photo} controls playsInline preload="metadata" />
                        </div>
                      )}
                      {p.photo && !p.video && (
                        <button type="button" className="gt-ph" onClick={() => !p.pending && setView(p.photo)}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.photo} alt={`Foto de ${p.name}`} loading="lazy" />
                          {p.moment && <i>Foto de grupo</i>}
                        </button>
                      )}
                      {p.body && <p>{p.body}</p>}
                      <small className="gt-t">
                        {p.pending ? <Icon name="clock" size={11} /> : time(p.at)}
                        {p.mine && !p.pending && open && <button type="button" onClick={() => setDel(p.id)} aria-label="Borrar mensaje"><Icon name="trash" size={12} /></button>}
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
                  {file.video ? <video src={file.url} muted playsInline preload="metadata" /> : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={file.url} alt="Foto elegida" />
                  )}
                  {file.moment && momentOpen && <i>Foto de grupo</i>}
                  <button type="button" aria-label={file.video ? 'Quitar vídeo' : 'Quitar foto'} onClick={() => { URL.revokeObjectURL(file.url); setFile(null); }}><Icon name="close" size={14} /></button>
                </div>
              )}
              {err && <p className="plerr" role="alert">{err}</p>}
              <div className="gt-in">
                <label className="gt-ib" aria-label="Mandar una foto o un vídeo">
                  <Icon name="image" size={20} />
                  <input type="file" accept="image/*,video/mp4,video/quicktime,video/webm" hidden onChange={(e) => { choose(e.target.files?.[0], false); e.target.value = ''; }} />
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
                <button type="button" className="gt-send" onClick={send} disabled={!text.trim() && !file} aria-label="Enviar">
                  <Icon name="send" size={18} />
                </button>
              </div>
            </div>
          ) : (
            <p className="gc-closed">Esta noche ya desapareció.</p>
          )}
        </div>,
        document.body,
      )}

      {del && <Confirm title="¿Borrar el mensaje?" text="Se borrará para todo el grupo." action="Borrar" onOk={() => remove(del)} onClose={() => setDel(null)} />}
      {story && <NightStory title={longDay(night)} shots={shots} tz={tz} onClose={() => setStory(false)} />}

      {view && typeof document !== 'undefined' && createPortal(
        <div className="gt-view" role="dialog" aria-label="Foto" onClick={() => setView(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={view} alt="Foto de la noche" />
          <div className="gt-view-a" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => savePhoto(view)}><Icon name="dl" size={18} />Guardar</button>
            <button type="button" onClick={() => setView(null)} aria-label="Cerrar"><Icon name="close" size={20} /></button>
          </div>
        </div>,
        document.body,
      )}
    </section>
  );
}
