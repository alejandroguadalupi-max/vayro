'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { StoryRow, StoryViewer, type FeedItem, type Who } from '@/components/Stories';
import type { Spot as MapSpot } from '@/components/GCMap';
import { directions, GC_CENTER, ZONES, zoneLabel, type ZoneId } from '@/lib/gc';
import { norm, type Venue } from '@/lib/geo';
import { addDays, nightChip, nightPhrase } from '@/lib/plans';
import { createClient } from '@/lib/supabase/client';
import { clearPlan, savePlan } from './actions';

const GCMap = dynamic(() => import('@/components/GCMap').then((m) => m.GCMap), { ssr: false, loading: () => <div className="gcm loading" /> });

export type Spot = Venue & { zone: string; featured: boolean; promo: string; tickets_url: string; addr: string };
export type WeekRow = { night: string; venue_id: string; people: number };
export type MyPlan = { night: string; venue: Venue };
export type Friend = { profile_id: string; name: string; photo_url: string | null; night: string; venue_id: string; venue: string };
/** Quien va: nombre y foto siempre; `st` = tiene estado hoy y su cuenta te deja verlo. */
type Person = { id?: string; name: string; photo: string | null; handle: string; pub?: boolean; st?: boolean };
export type NightRow = { venue_id: string; name: string; lat: number; lng: number; km: number; people: number; mine: boolean; names: Person[] };

/** Cuánto se anima una discoteca, en llamas. */
const flames = (n: number) => (n >= 30 ? '🔥🔥🔥' : n >= 12 ? '🔥🔥' : n >= 4 ? '🔥' : '');
const van = (n: number) => (n === 1 ? 'va' : 'van');

export function Salir({
  today, start, focus, spots, week, mine, friends, hasLeague, initialNight, feed, me, isPublic, ready,
}: {
  today: string; start: string; focus: string | null; spots: Spot[]; week: WeekRow[]; mine: MyPlan[]; friends: Friend[];
  hasLeague: boolean; initialNight: { night: string; rows: NightRow[] }; feed: FeedItem[]; me: Who; isPublic: boolean; ready: boolean;
}) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)), [today]);
  const [sel, setSel] = useState(start);
  const [zone, setZone] = useState<ZoneId>('todo');
  const [mode, setMode] = useState<'lista' | 'mapa'>('lista');
  const [cache, setCache] = useState<Record<string, NightRow[]>>({ [initialNight.night]: initialNight.rows });
  const [weekRows, setWeekRows] = useState(week);
  const [plans, setPlans] = useState<Record<string, Venue>>(() => Object.fromEntries(mine.map((p) => [p.night, p.venue])));
  const [open, setOpen] = useState<string | null>(focus);
  const [picker, setPicker] = useState(false);
  const [more, setMore] = useState(false);
  const [story, setStory] = useState<Who | null>(null);
  const [err, setErr] = useState('');
  const [pending, startT] = useTransition();
  const sb = useRef<ReturnType<typeof createClient> | null>(null);
  const db = () => (sb.current ??= createClient());

  // Lista o mapa: se recuerda lo último que elegiste.
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (localStorage.getItem('vy-salir-mode') === 'mapa') setMode('mapa');
    } catch {}
  }, []);
  const pickMode = (m: 'lista' | 'mapa') => {
    setMode(m);
    try {
      localStorage.setItem('vy-salir-mode', m);
    } catch {}
  };

  const loadNight = useCallback(async (night: string) => {
    const { data, error } = await db().rpc('night_venues', { p_night: night, p_lat: GC_CENTER.lat, p_lng: GC_CENTER.lng, p_km: 60 });
    if (!error) setCache((c) => ({ ...c, [night]: (data ?? []) as NightRow[] }));
  }, []);
  const loadWeek = useCallback(async () => {
    const { data, error } = await db().rpc('island_nights', { p_from: today, p_to: addDays(today, 6) });
    if (!error) setWeekRows((data ?? []) as WeekRow[]);
  }, [today]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!cache[sel]) loadNight(sel);
  }, [sel, cache, loadNight]);

  // Al volver a la app, datos frescos (la gente se apunta sobre la marcha).
  useEffect(() => {
    const on = () => {
      if (document.visibilityState === 'visible') {
        loadNight(sel);
        loadWeek();
      }
    };
    document.addEventListener('visibilitychange', on);
    const t = window.setInterval(on, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', on);
      window.clearInterval(t);
    };
  }, [sel, loadNight, loadWeek]);

  const byId = useMemo(() => new Map(spots.map((s) => [s.id, s])), [spots]);
  const rows = cache[sel];
  const rowOf = useMemo(() => new Map((rows ?? []).map((r) => [r.venue_id, r])), [rows]);
  const my = plans[sel];
  const phrase = nightPhrase(sel, today);
  const Phrase = phrase[0].toUpperCase() + phrase.slice(1);
  const inZone = useCallback((s: { zone: string }) => zone === 'todo' || s.zone === zone, [zone]);

  const totals = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of weekRows) m.set(r.night, (m.get(r.night) ?? 0) + r.people);
    return m;
  }, [weekRows]);
  const total = rows ? rows.reduce((a, r) => a + r.people, 0) : totals.get(sel) ?? 0;

  // Todas las discotecas de la zona: primero las que tienen gente, luego las destacadas, luego por nombre.
  const ranked = useMemo(() => spots
    .filter(inZone)
    .map((s) => ({ s, r: rowOf.get(s.id) ?? null }))
    .sort((a, b) => (b.r?.people ?? 0) - (a.r?.people ?? 0) || Number(b.s.featured) - Number(a.s.featured) || a.s.name.localeCompare(b.s.name)),
  [spots, rowOf, inZone]);
  const hot = ranked.filter((x) => x.r);
  const top = hot[0] ?? null;
  const shown = more ? ranked : ranked.slice(0, Math.max(8, hot.length));

  const mapSpots = useMemo<MapSpot[]>(() => spots.map((s) => {
    const r = rowOf.get(s.id);
    return { id: s.id, name: s.name, lat: s.lat, lng: s.lng, count: r?.people ?? 0, mine: my?.id === s.id, hot: (r?.people ?? 0) >= 12, featured: s.featured };
  }), [spots, rowOf, my]);

  const tickets = useMemo(() => spots.filter((s) => s.tickets_url), [spots]);

  const go = (venue: Venue) => {
    const night = sel;
    const before = plans[night];
    setErr('');
    setPlans((p) => ({ ...p, [night]: venue }));
    navigator.vibrate?.(15);
    startT(async () => {
      const r = await savePlan(night, venue.id);
      if (!r.ok) {
        setErr(r.error);
        setPlans((p) => {
          const n = { ...p };
          if (before) n[night] = before;
          else delete n[night];
          return n;
        });
      }
      await Promise.all([loadNight(night), loadWeek()]);
    });
  };

  const drop = () => {
    const night = sel;
    const before = plans[night];
    setPlans((p) => {
      const n = { ...p };
      delete n[night];
      return n;
    });
    startT(async () => {
      const r = await clearPlan(night);
      if (!r.ok) {
        setErr(r.error);
        setPlans((p) => ({ ...p, [night]: before }));
      }
      await Promise.all([loadNight(night), loadWeek()]);
    });
  };

  const share = async (v: Venue) => {
    const url = `${location.origin}/salir?d=${encodeURIComponent(v.id)}&n=${sel}`;
    const text = `${Phrase} salgo por ${v.name}. ¿Te vienes? Mira quién más va en Vayro 👇`;
    try {
      if (navigator.share) await navigator.share({ title: v.name, text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setErr('Enlace copiado. Pégalo donde quieras.');
      }
    } catch {}
  };

  const friendsBy = useMemo(() => {
    const m = new Map<string, Friend[]>();
    for (const f of friends) m.set(f.night, [...(m.get(f.night) ?? []), f]);
    return m;
  }, [friends]);
  const friendsTonight = friendsBy.get(sel) ?? [];
  const openSpot = open ? byId.get(open) ?? null : null;
  const myRow = my ? rowOf.get(my.id) : undefined;

  return (
    <div className="wrap page sx">
      <header className="sx-hero">
        <p className="sx-k"><Icon name="pin" size={13} /> Gran Canaria</p>
        <h1>¿Dónde salís {phrase}?</h1>
        <div className="sx-stat">
          <b>{total}</b>
          <span>
            {total === 1 ? 'persona sale' : 'personas salen'} {phrase}
            {top && <small>Lo más top: <button type="button" onClick={() => setOpen(top.s.id)}>{top.s.name} {flames(top.r!.people)}</button></small>}
          </span>
        </div>
        <div className="sx-days" role="tablist" aria-label="Noche">
          {days.map((d) => {
            const n = totals.get(d) ?? 0;
            return (
              <button key={d} type="button" role="tab" aria-selected={d === sel} className={`${d === sel ? 'on' : ''}${plans[d] ? ' mine' : ''}`} onClick={() => { setSel(d); setErr(''); setMore(false); }}>
                <span>{nightChip(d, today)}</span>
                <small>{n > 0 ? `${n} 🔥` : '·'}</small>
              </button>
            );
          })}
        </div>
      </header>

      <StoryRow feed={feed} me={me} venues={spots.map((s) => ({ id: s.id, name: s.name }))} defaultVenue={plans[today]?.id ?? null} />

      {my ? (
        <div className="sx-mine">
          <button type="button" className="sx-mine-t" onClick={() => setOpen(my.id)}>
            <span className="sx-mine-ic">🎉</span>
            <span>
              <small>Tú {phrase}</small>
              <b>{my.name}</b>
              <small>{myRow ? `${myRow.people} ${myRow.people === 1 ? 'persona va' : 'personas van'} contigo` : 'Comparte tu plan y que se apunten'}</small>
            </span>
          </button>
          <button type="button" className="icobtn" onClick={() => share(my)} aria-label="Compartir mi plan"><Icon name="send" size={17} /></button>
          <button type="button" className="icobtn" aria-label="Quitar mi plan" onClick={drop} disabled={pending}><Icon name="close" size={17} /></button>
        </div>
      ) : (
        <button type="button" className="sx-cta" onClick={() => setPicker(true)}>
          <span className="sx-cta-ic"><Icon name="pin" /></span>
          <span><b>¿A qué discoteca vas {phrase}?</b><small>Apúntate en un toque y mira quién más va</small></span>
          <Icon name="chev" />
        </button>
      )}
      <p className="sx-priv">
        <Icon name="lock" size={12} /> Sales con tu nombre y tu foto. Cuenta <b>{isPublic ? 'pública' : 'privada'}</b>: {isPublic ? 'todos ven tus estados' : 'solo tu gente ve tus estados'}. <Link href="/ajustes#salir">Cambiar</Link>
      </p>
      {err && !openSpot && <p className="plerr" role="alert">{err}</p>}
      {!ready && <p className="plerr soft">Falta un paso en la base de datos para activar los planes.</p>}

      {tickets.map((t) => (
        <div key={t.id} className="sx-tix">
          <button type="button" className="sx-tix-t" onClick={() => setOpen(t.id)}>
            <span className="sx-tix-ic">🎟️</span>
            <span><b>Entradas para {t.name}</b><small>{t.promo || 'Compra tu entrada antes de ir'}</small></span>
          </button>
          <a className="btn acc sm" href={t.tickets_url} target="_blank" rel="noopener sponsored">Comprar</a>
        </div>
      ))}

      <div className="sx-bar">
        <div className="sx-seg" role="tablist" aria-label="Vista">
          <button type="button" role="tab" aria-selected={mode === 'lista'} className={mode === 'lista' ? 'on' : ''} onClick={() => pickMode('lista')}><Icon name="list" size={15} />Lista</button>
          <button type="button" role="tab" aria-selected={mode === 'mapa'} className={mode === 'mapa' ? 'on' : ''} onClick={() => pickMode('mapa')}><Icon name="pin" size={15} />Mapa</button>
        </div>
        <button type="button" className="sx-search" onClick={() => setPicker(true)} aria-label="Buscar discoteca"><Icon name="search" size={17} /></button>
      </div>
      <div className="sx-zones" role="tablist" aria-label="Zona">
        {ZONES.map((z) => (
          <button key={z.id} type="button" role="tab" aria-selected={z.id === zone} className={z.id === zone ? 'on' : ''} onClick={() => { setZone(z.id); setMore(false); }}>{z.label}</button>
        ))}
      </div>

      {mode === 'mapa' ? (
        <div className="sl-map">
          <GCMap spots={mapSpots} selected={open} onPick={setOpen} zone={zone} tall />
          <span className="sl-legend"><i className="dot" /> Discoteca <i className="dot has" /> Va gente</span>
        </div>
      ) : rows === undefined ? (
        <div className="plskel" aria-hidden><span /><span /><span /></div>
      ) : (
        <>
          {hot.length === 0 && <p className="plempty">Aún nadie ha dicho dónde sale {phrase}{zone !== 'todo' ? ` por ${zoneLabel(zone)}` : ''}. Apúntate y serás el primero.</p>}
          <ul className="sx-list">
            {shown.map(({ s, r }, i) => {
              const n = r?.people ?? 0;
              const isMine = my?.id === s.id;
              const faces = r?.names.slice(0, 3) ?? [];
              return (
                <li key={s.id}>
                  <button type="button" className={`sx-v${isMine ? ' me' : ''}${s.featured ? ' star' : ''}`} onClick={() => setOpen(s.id)}>
                    <span className={`sx-pos${n ? ' on' : ''}`}>{n ? i + 1 : <Icon name="pin" size={14} />}</span>
                    <span className="sx-vt">
                      <b>{s.name} {flames(n)}</b>
                      <small>
                        {zoneLabel(s.zone as ZoneId)}
                        {s.tickets_url && <em className="sx-chip">🎟️ Entradas</em>}
                        {isMine && <em className="sx-chip me">Vas tú</em>}
                      </small>
                    </span>
                    {faces.length > 0 && (
                      <span className="sx-faces" aria-hidden>
                        {faces.map((p, k) => <span key={k} className={p.st ? 'st' : ''}><Avatar name={p.name} photoUrl={p.photo} /></span>)}
                      </span>
                    )}
                    <span className={`sx-n${n ? '' : ' zero'}`}><b>{n}</b><small>{van(n)}</small></span>
                  </button>
                </li>
              );
            })}
          </ul>
          {ranked.length > shown.length && (
            <button type="button" className="sl-allbtn" onClick={() => setMore(true)}>Ver todas las discotecas{zone !== 'todo' ? ` de ${zoneLabel(zone)}` : ''} ({ranked.length}) <Icon name="chev" size={14} /></button>
          )}
        </>
      )}

      <section className="sl-sec">
        <div className="sl-sech">
          <h2>Tus amigos</h2>
          <Link href="/liga" className="small">{hasLeague ? 'Tu liga' : 'Crear liga'} <Icon name="chev" size={12} /></Link>
        </div>
        {!hasLeague ? (
          <Link href="/liga" className="sl-league">
            <span>🏆</span>
            <span><b>Cread una liga con tus amigos</b><small>Veréis a dónde sale cada uno esta semana.</small></span>
          </Link>
        ) : friends.length === 0 ? (
          <p className="plempty">Ninguno de tus amigos ha dicho aún dónde sale esta semana.</p>
        ) : (
          <ul className="sl-friends">
            {days.filter((d) => friendsBy.has(d)).map((d) => (
              <li key={d} className={d === sel ? 'on' : ''}>
                <button type="button" onClick={() => setSel(d)} className="sl-fday">{nightChip(d, today)}</button>
                <div className="sl-fl">
                  {(friendsBy.get(d) ?? []).map((f) => (
                    <button type="button" key={f.profile_id + f.night} className="sl-f" onClick={() => { setSel(d); setOpen(f.venue_id); }}>
                      <Avatar name={f.name} photoUrl={f.photo_url} />
                      <span><b>{f.name}</b><small>{f.venue}</small></span>
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
        {hasLeague && friendsTonight.length > 0 && !my && (
          <p className="small mute" style={{ marginTop: 8 }}>{friendsTonight.length === 1 ? `${friendsTonight[0].name} sale` : `${friendsTonight.length} amigos salen`} {phrase}. ¿Te apuntas con ellos?</p>
        )}
      </section>

      {openSpot && (
        <VenueSheet
          spot={openSpot}
          row={rowOf.get(openSpot.id) ?? null}
          week={days.map((d) => ({ d, label: nightChip(d, today), n: weekRows.find((w) => w.night === d && w.venue_id === openSpot.id)?.people ?? 0, on: d === sel }))}
          phrase={phrase}
          mine={my?.id === openSpot.id}
          otherPlan={my && my.id !== openSpot.id ? my.name : null}
          pending={pending}
          friends={friendsTonight.filter((f) => f.venue_id === openSpot.id)}
          onGo={() => go(openSpot)}
          onDrop={drop}
          onShare={() => share(openSpot)}
          onStory={setStory}
          err={err}
          onClose={() => { setOpen(null); setErr(''); }}
        />
      )}

      {picker && (
        <Picker spots={spots} rowOf={rowOf} phrase={phrase} onPick={(id) => { setPicker(false); setOpen(id); }} onClose={() => setPicker(false)} />
      )}

      {story && <StoryViewer who={story} onClose={() => setStory(null)} />}
    </div>
  );
}

/** Ficha de una discoteca: entradas, quién va (con sus estados), la semana, apuntarse, cómo llegar y compartir. */
function VenueSheet({
  spot, row, week, phrase, mine, otherPlan, pending, friends, onGo, onDrop, onShare, onStory, err, onClose,
}: {
  spot: Spot; row: NightRow | null; week: { d: string; label: string; n: number; on: boolean }[]; phrase: string; mine: boolean; otherPlan: string | null;
  pending: boolean; friends: Friend[]; onGo: () => void; onDrop: () => void; onShare: () => void; onStory: (w: Who) => void; err: string; onClose: () => void;
}) {
  const n = row?.people ?? 0;
  const people = row?.names ?? [];
  const hidden = row ? Math.max(0, row.people - people.length - (row.mine ? 1 : 0)) : 0;
  const max = Math.max(1, ...week.map((w) => w.n));
  return (
    <Sheet title={spot.name} onClose={onClose}>
      <div className="vs">
        <p className="vs-k">
          {zoneLabel(spot.zone as ZoneId)}{spot.addr && ` · ${spot.addr}`}
          {spot.featured && <span className="vs-feat">Destacada</span>}
        </p>
        {spot.promo && <p className="vs-promo">✨ {spot.promo}</p>}
        {spot.tickets_url && (
          <a className="vs-tix" href={spot.tickets_url} target="_blank" rel="noopener sponsored">
            <span>🎟️</span><span><b>Comprar entradas</b><small>Asegura tu entrada antes de ir</small></span><Icon name="chev" />
          </a>
        )}

        <div className="vs-now">
          <span className="vs-num"><b>{n}</b><small>{n === 1 ? 'persona va' : 'personas van'} {phrase}</small></span>
          <span className="vs-fl">{flames(n)}</span>
        </div>

        {people.length > 0 ? (
          <ul className="vs-ppl" aria-label="Quién va">
            {people.map((p, k) => {
              const canSee = !!p.st && !!p.id;
              return (
                <li key={p.id ?? p.handle ?? k}>
                  <button type="button" disabled={!canSee} onClick={() => canSee && onStory({ id: p.id!, name: p.name, photo: p.photo })} className={canSee ? 'st' : ''} aria-label={canSee ? `Ver los estados de ${p.name}` : p.name}>
                    <span className="vs-pav"><Avatar name={p.name} photoUrl={p.photo} size="md" /></span>
                    <small>{p.name}{p.pub === false && <Icon name="lock" size={10} />}</small>
                  </button>
                </li>
              );
            })}
            {hidden > 0 && <li className="vs-more"><span>+{hidden}</span><small>más</small></li>}
          </ul>
        ) : (
          <p className="small mute">{mine && n === 1 ? 'De momento solo vas tú. Comparte tu plan y que se apunten.' : n > 0 ? 'Hay gente apuntada.' : 'Aún no va nadie de Vayro. Sé el primero.'}</p>
        )}
        {people.some((p) => p.st) && <p className="vs-hint">Toca a quien tiene el círculo de color para ver sus estados.</p>}
        {friends.length > 0 && <p className="vs-friends">🏆 De tu liga: {friends.map((f) => f.name).join(', ')}</p>}

        <div className="vs-week" aria-label="Gente por noche esta semana">
          {week.map((w) => (
            <span key={w.d} className={w.on ? 'on' : ''}>
              <i style={{ height: `${w.n ? Math.max(12, (w.n / max) * 100) : 4}%` }} />
              <small>{w.label.replace('Mañana', 'Mñn')}</small>
              {w.n > 0 && <b>{w.n}</b>}
            </span>
          ))}
        </div>

        {mine ? <div className="vs-yes"><Icon name="check" size={18} /> Vas {phrase}</div> : otherPlan && <p className="small mute">Ahora mismo vas a {otherPlan}: si te apuntas aquí, se cambia.</p>}
        {err && <p className="plerr" role="alert">{err}</p>}
        <div className="vs-acts">
          {mine
            ? <button type="button" className="btn ghost" onClick={onDrop} disabled={pending}>Ya no voy</button>
            : <button type="button" className="btn acc vs-go" onClick={onGo} disabled={pending}>🎉 Me apunto</button>}
          <a className="btn sec" href={directions(spot)} target="_blank" rel="noopener noreferrer"><Icon name="pin" size={16} />Cómo llegar</a>
          <button type="button" className="btn sec" onClick={onShare}><Icon name="send" size={16} />Compartir</button>
        </div>
      </div>
    </Sheet>
  );
}

/** Buscar discoteca por nombre o zona. Solo las que tenemos cargadas (no se pueden añadir). */
function Picker({ spots, rowOf, phrase, onPick, onClose }: {
  spots: Spot[]; rowOf: Map<string, NightRow>; phrase: string; onPick: (id: string) => void; onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const [zone, setZone] = useState<ZoneId>('todo');
  const list = useMemo(() => {
    const n = norm(q);
    return spots
      .filter((s) => (zone === 'todo' || s.zone === zone) && (!n || norm(s.name).includes(n)))
      .sort((a, b) => (rowOf.get(b.id)?.people ?? 0) - (rowOf.get(a.id)?.people ?? 0) || Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name));
  }, [spots, q, zone, rowOf]);

  return (
    <Sheet title={`¿Dónde vas ${phrase}?`} onClose={onClose}>
      <label className="plsearch"><Icon name="search" size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar discoteca" aria-label="Buscar discoteca" /></label>
      <div className="sx-zones pk">
        {ZONES.map((z) => <button key={z.id} type="button" className={z.id === zone ? 'on' : ''} onClick={() => setZone(z.id)}>{z.label}</button>)}
      </div>
      <ul className="pllist">
        {list.map((s) => {
          const n = rowOf.get(s.id)?.people ?? 0;
          return (
            <li key={s.id}>
              <button type="button" onClick={() => onPick(s.id)}>
                <span className="pll-t"><b>{s.name}{s.tickets_url ? ' 🎟️' : ''}</b><small>{zoneLabel(s.zone as ZoneId)}</small></span>
                {n > 0 && <span className="pll-n">{n} {van(n)}</span>}
              </button>
            </li>
          );
        })}
        {list.length === 0 && <li className="pll-empty">No encontramos «{q}» en Gran Canaria.</li>}
      </ul>
    </Sheet>
  );
}
