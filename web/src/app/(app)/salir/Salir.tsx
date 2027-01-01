'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import type { Spot as MapSpot } from '@/components/GCMap';
import { directions, GC_CENTER, ZONES, zoneLabel, zoneOf, type ZoneId } from '@/lib/gc';
import { norm, type Venue } from '@/lib/geo';
import { addDays, nightChip, nightPhrase } from '@/lib/plans';
import { createClient } from '@/lib/supabase/client';
import { addVenue, clearPlan, savePlan, setPlanVisibility, type Vis } from './actions';

const GCMap = dynamic(() => import('@/components/GCMap').then((m) => m.GCMap), { ssr: false, loading: () => <div className="gcm loading" /> });

export type Spot = Venue & { zone: string; featured: boolean; promo: string };
export type WeekRow = { night: string; venue_id: string; people: number };
export type MyPlan = { night: string; vis: Vis; venue: Venue };
export type Friend = { profile_id: string; name: string; photo_url: string | null; night: string; venue_id: string; venue: string };
type Person = { name: string; photo: string | null; handle: string };
export type NightRow = { venue_id: string; name: string; lat: number; lng: number; km: number; people: number; mine: boolean; names: Person[] };

const VIS: { id: Vis; t: string; d: string }[] = [
  { id: 'all', t: 'Todo el mundo', d: 'Tu nombre sale en la lista de la discoteca' },
  { id: 'friends', t: 'Mis amigos de la Liga', d: 'Para los demás eres un número más' },
  { id: 'anon', t: 'Nadie', d: 'Solo sumas al número de gente que va' },
];

const readVis = (): Vis => {
  try {
    const v = localStorage.getItem('vy-vis');
    return v === '"all"' || v === '"anon"' || v === '"friends"' ? (JSON.parse(v) as Vis) : 'friends';
  } catch {
    return 'friends';
  }
};

/** "Ana", "Ana y Leo", "Ana, Leo y 12 más". */
function who(ps: Person[], hidden = 0): string {
  const n = ps.map((p) => p.name);
  const rest = Math.max(0, n.length - 2) + hidden;
  if (!rest) return n.join(' y ');
  return `${n.slice(0, 2).join(', ')} y ${rest} más`;
}

/** Cuánto se anima una discoteca, en llamas. */
const flames = (n: number) => (n >= 30 ? '🔥🔥🔥' : n >= 12 ? '🔥🔥' : n >= 4 ? '🔥' : '');

export function Salir({
  today, start, focus, spots, week, mine, friends, hasLeague, initialNight, ready,
}: {
  today: string; start: string; focus: string | null; spots: Spot[]; week: WeekRow[]; mine: MyPlan[]; friends: Friend[];
  hasLeague: boolean; initialNight: { night: string; rows: NightRow[] }; ready: boolean;
}) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)), [today]);
  const [sel, setSel] = useState(start);
  const [zone, setZone] = useState<ZoneId>('todo');
  const [cache, setCache] = useState<Record<string, NightRow[]>>({ [initialNight.night]: initialNight.rows });
  const [weekRows, setWeekRows] = useState(week);
  const [plans, setPlans] = useState<Record<string, { venue: Venue; vis: Vis }>>(() => Object.fromEntries(mine.map((p) => [p.night, { venue: p.venue, vis: p.vis }])));
  const [extra, setExtra] = useState<Spot[]>([]);
  const [open, setOpen] = useState<string | null>(focus);
  const [picker, setPicker] = useState(false);
  const [all, setAll] = useState(false);
  const [vis, setVis] = useState<Vis>('friends');
  const [err, setErr] = useState('');
  const [pending, startT] = useTransition();
  const sb = useRef<ReturnType<typeof createClient> | null>(null);
  const db = () => (sb.current ??= createClient());

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVis(readVis());
  }, []);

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

  const allSpots = useMemo(() => [...spots, ...extra.filter((e) => !spots.some((s) => s.id === e.id))], [spots, extra]);
  const byId = useMemo(() => new Map(allSpots.map((s) => [s.id, s])), [allSpots]);
  const rows = cache[sel];
  const rowOf = useMemo(() => new Map((rows ?? []).map((r) => [r.venue_id, r])), [rows]);
  const my = plans[sel];
  const phrase = nightPhrase(sel, today);
  const Phrase = phrase[0].toUpperCase() + phrase.slice(1);
  const inZone = (s: { zone: string }) => zone === 'todo' || s.zone === zone;

  const totals = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of weekRows) m.set(r.night, (m.get(r.night) ?? 0) + r.people);
    return m;
  }, [weekRows]);
  const tonightTotal = rows ? rows.reduce((a, r) => a + r.people, 0) : totals.get(sel) ?? 0;

  const mapSpots = useMemo<MapSpot[]>(() => allSpots.map((s) => {
    const r = rowOf.get(s.id);
    return { id: s.id, name: s.name, lat: s.lat, lng: s.lng, count: r?.people ?? 0, mine: my?.venue.id === s.id, hot: (r?.people ?? 0) >= 12, featured: s.featured };
  }), [allSpots, rowOf, my]);

  const top = useMemo(() => (rows ?? [])
    .filter((r) => inZone(byId.get(r.venue_id) ?? { zone: '' }))
    .sort((a, b) => b.people - a.people)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    .slice(0, 10), [rows, zone, byId]);

  const go = (venue: Venue, v: Vis = my?.vis ?? vis) => {
    const night = sel;
    const before = plans[night];
    setErr('');
    setPlans((p) => ({ ...p, [night]: { venue, vis: v } }));
    try {
      localStorage.setItem('vy-vis', JSON.stringify(v));
    } catch {}
    setVis(v);
    navigator.vibrate?.(15);
    startT(async () => {
      const r = await savePlan(night, venue, v);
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

  const changeVis = (v: Vis) => {
    const night = sel;
    if (!plans[night]) {
      setVis(v);
      return;
    }
    setPlans((p) => ({ ...p, [night]: { ...p[night], vis: v } }));
    setVis(v);
    try {
      localStorage.setItem('vy-vis', JSON.stringify(v));
    } catch {}
    startT(async () => {
      const r = await setPlanVisibility(night, v);
      if (!r.ok) setErr(r.error);
      await loadNight(night);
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

  return (
    <div className="wrap page salir">
      <header className="sl-h">
        <p className="hkick"><Icon name="pin" size={14} /> Gran Canaria</p>
        <h1>¿Dónde salís?</h1>
        <p className="sl-sub">
          {tonightTotal > 0
            ? <><b>{tonightTotal}</b> {tonightTotal === 1 ? 'persona sale' : 'personas salen'} {phrase}{top[0] ? <> · lo más top: <b>{top[0].name}</b></> : null}</>
            : <>Apúntate a tu discoteca y mira quién más va {phrase}.</>}
        </p>
      </header>

      <div className="pldays sl-days" role="tablist">
        {days.map((d) => {
          const n = totals.get(d) ?? 0;
          return (
            <button key={d} type="button" role="tab" aria-selected={d === sel} className={`plday${d === sel ? ' on' : ''}${plans[d] ? ' mine' : ''}`} onClick={() => { setSel(d); setErr(''); }}>
              {nightChip(d, today)}
              {n > 0 && <i>{n}</i>}
            </button>
          );
        })}
      </div>

      {my ? (
        <div className="plmine sl-mine">
          <div className="plmine-r">
            <span className="plmine-ic">🎉</span>
            <button type="button" className="plmine-t sl-minebtn" onClick={() => setOpen(my.venue.id)}>
              <small>Tú {phrase}</small>
              <b>{my.venue.name}</b>
              {rowOf.get(my.venue.id) && <small>{rowOf.get(my.venue.id)!.people} {rowOf.get(my.venue.id)!.people === 1 ? 'persona va' : 'personas van'}</small>}
            </button>
            <button type="button" className="plbtn" onClick={() => share(my.venue)} aria-label="Compartir mi plan"><Icon name="send" size={15} /></button>
            <button type="button" className="plx" aria-label="Quitar mi plan" onClick={drop} disabled={pending}><Icon name="close" size={16} /></button>
          </div>
          <VisPick value={my.vis} onChange={changeVis} compact />
        </div>
      ) : (
        <button type="button" className="plpick" onClick={() => setPicker(true)}>
          <span className="plpick-ic"><Icon name="pin" /></span>
          <span><b>¿A qué discoteca vas {phrase}?</b><small>Apúntate y verás quién más va</small></span>
          <Icon name="chev" />
        </button>
      )}
      {err && <p className="plerr" role="alert">{err}</p>}
      {!ready && <p className="plerr soft">Falta un paso en la base de datos para activar los planes.</p>}

      <div className="sl-zones" role="tablist" aria-label="Zona">
        {ZONES.map((z) => (
          <button key={z.id} type="button" role="tab" aria-selected={z.id === zone} className={z.id === zone ? 'on' : ''} onClick={() => setZone(z.id)}>{z.label}</button>
        ))}
      </div>

      <div className="sl-map">
        <GCMap spots={mapSpots} selected={open} onPick={setOpen} zone={zone} tall />
        <span className="sl-legend"><i className="dot" /> Discoteca <i className="dot has" /> Va gente</span>
      </div>

      <section className="sl-sec">
        <h2>{Phrase}{zone !== 'todo' ? ` en ${zoneLabel(zone)}` : ''}</h2>
        {rows === undefined ? (
          <div className="plskel" aria-hidden><span /><span /><span /></div>
        ) : top.length === 0 ? (
          <p className="plempty">Aún nadie ha dicho dónde sale {phrase}{zone !== 'todo' ? ` por ${zoneLabel(zone)}` : ''}. Apúntate y serás el primero: los demás lo verán en el mapa.</p>
        ) : (
          <ol className="sl-top">
            {top.map((r, i) => {
              const s = byId.get(r.venue_id);
              const me = my?.venue.id === r.venue_id;
              const hidden = Math.max(0, r.people - r.names.length - (r.mine ? 1 : 0));
              const max = top[0].people || 1;
              return (
                <li key={r.venue_id} className={me ? 'me' : ''}>
                  <button type="button" className="sl-row" onClick={() => setOpen(r.venue_id)}>
                    <span className="sl-pos">{i + 1}</span>
                    <span className="sl-t">
                      <b>{r.name} {flames(r.people)}</b>
                      <small>{s ? zoneLabel(s.zone as ZoneId) : ''}{r.names.length > 0 && <> · {who(r.names, hidden)}</>}{me && ' · tú también'}</small>
                      <span className="sl-bar"><i style={{ width: `${Math.max(8, (r.people / max) * 100)}%` }} /></span>
                    </span>
                    <span className="sl-n"><b>{r.people}</b><small>{r.people === 1 ? 'va' : 'van'}</small></span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="sl-sec">
        <div className="sl-sech">
          <h2>Tus amigos</h2>
          <Link href="/liga" className="small">{hasLeague ? 'Tu liga' : 'Crear liga'} <Icon name="chev" size={12} /></Link>
        </div>
        {!hasLeague ? (
          <Link href="/liga" className="sl-league">
            <span>🏆</span>
            <span><b>Cread una liga con tus amigos</b><small>Veréis a dónde sale cada uno y quién conoce a más gente cada mes.</small></span>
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

      <section className="sl-sec">
        <button type="button" className="sl-allbtn" onClick={() => setAll((x) => !x)} aria-expanded={all}>
          Todas las discotecas{zone !== 'todo' ? ` de ${zoneLabel(zone)}` : ''} ({allSpots.filter(inZone).length}) <Icon name="chev" size={14} />
        </button>
        {all && (
          <ul className="pllist sl-all">
            {allSpots.filter(inZone).sort((a, b) => (rowOf.get(b.id)?.people ?? 0) - (rowOf.get(a.id)?.people ?? 0) || a.name.localeCompare(b.name)).map((s) => {
              const n = rowOf.get(s.id)?.people ?? 0;
              return (
                <li key={s.id}>
                  <button type="button" className={my?.venue.id === s.id ? 'on' : ''} onClick={() => setOpen(s.id)}>
                    <span className="pll-t"><b>{s.name}</b><small>{zoneLabel(s.zone as ZoneId)}</small></span>
                    {n > 0 && <span className="pll-n">{n} {n === 1 ? 'va' : 'van'}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <button type="button" className="plmissing" onClick={() => setPicker(true)}>¿Falta tu discoteca? <b>Añádela en el mapa</b></button>
      </section>

      {openSpot && (
        <VenueSheet
          spot={openSpot}
          row={rowOf.get(openSpot.id) ?? null}
          week={days.map((d) => ({ d, label: nightChip(d, today), n: weekRows.find((w) => w.night === d && w.venue_id === openSpot.id)?.people ?? 0, on: d === sel }))}
          phrase={phrase}
          mine={my?.venue.id === openSpot.id}
          otherPlan={my && my.venue.id !== openSpot.id ? my.venue.name : null}
          vis={my?.vis ?? vis}
          onVis={changeVis}
          pending={pending}
          friends={friendsTonight.filter((f) => f.venue_id === openSpot.id)}
          onGo={() => go(openSpot)}
          onDrop={drop}
          onShare={() => share(openSpot)}
          err={err}
          onClose={() => { setOpen(null); }}
        />
      )}

      {picker && (
        <Picker
          spots={allSpots}
          rowOf={rowOf}
          phrase={phrase}
          onPick={(id) => { setPicker(false); setOpen(id); }}
          onAdded={(v) => { setExtra((x) => [...x, v]); setPicker(false); setOpen(v.id); }}
          onClose={() => setPicker(false)}
        />
      )}
    </div>
  );
}

function VisPick({ value, onChange, compact = false }: { value: Vis; onChange: (v: Vis) => void; compact?: boolean }) {
  return (
    <div className={`plvis${compact ? ' compact' : ''}`}>
      <span className="plvis-k">¿Quién ve tu nombre?</span>
      <div className="plvis-o" role="radiogroup">
        {VIS.map((v) => (
          <button key={v.id} type="button" role="radio" aria-checked={v.id === value} className={v.id === value ? 'on' : ''} onClick={() => onChange(v.id)}>{v.t}</button>
        ))}
      </div>
      {!compact && <small className="plvis-d">{VIS.find((v) => v.id === value)?.d}.</small>}
    </div>
  );
}

/** Ficha de una discoteca: quién va, cómo va la semana, apuntarse, cómo llegar y compartir. */
function VenueSheet({
  spot, row, week, phrase, mine, otherPlan, vis, onVis, pending, friends, onGo, onDrop, onShare, err, onClose,
}: {
  spot: Spot; row: NightRow | null; week: { d: string; label: string; n: number; on: boolean }[]; phrase: string; mine: boolean; otherPlan: string | null;
  vis: Vis; onVis: (v: Vis) => void; pending: boolean; friends: Friend[]; onGo: () => void; onDrop: () => void; onShare: () => void; err: string; onClose: () => void;
}) {
  const n = row?.people ?? 0;
  const hidden = row ? Math.max(0, row.people - row.names.length - (row.mine ? 1 : 0)) : 0;
  const max = Math.max(1, ...week.map((w) => w.n));
  return (
    <Sheet title={spot.name} onClose={onClose}>
      <div className="vs">
        <p className="vs-k">{zoneLabel(spot.zone as ZoneId)}{spot.featured && <span className="vs-feat">Destacada</span>}</p>
        {spot.promo && <p className="vs-promo">🎟️ {spot.promo}</p>}

        <div className="vs-now">
          <span className="vs-num"><b>{n}</b><small>{n === 1 ? 'persona va' : 'personas van'} {phrase}</small></span>
          <span className="vs-fl">{flames(n)}</span>
        </div>

        {row && row.names.length > 0 ? (
          <div className="vs-people">
            <div className="vs-faces">{row.names.slice(0, 8).map((p) => <Avatar key={p.handle} name={p.name} photoUrl={p.photo} />)}</div>
            <p>{who(row.names, hidden)}{mine && ' y tú'}</p>
          </div>
        ) : n > 0 ? (
          <p className="small mute">{mine && n === 1 ? 'De momento solo vas tú. Comparte tu plan y que se apunten.' : 'Los que van no enseñan su nombre.'}</p>
        ) : (
          <p className="small mute">Aún no va nadie de Vayro. Sé el primero: saldrá en el mapa.</p>
        )}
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

        {mine ? (
          <div className="vs-yes"><Icon name="check" size={18} /> Vas {phrase}</div>
        ) : (
          <>
            {otherPlan && <p className="small mute">Ahora mismo vas a {otherPlan}: si te apuntas aquí, se cambia.</p>}
            <VisPick value={vis} onChange={onVis} />
          </>
        )}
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

/** Buscar discoteca o añadir la que falte marcándola en el mapa. */
function Picker({ spots, rowOf, phrase, onPick, onAdded, onClose }: {
  spots: Spot[]; rowOf: Map<string, NightRow>; phrase: string; onPick: (id: string) => void; onAdded: (v: Spot) => void; onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const [zone, setZone] = useState<ZoneId>('todo');
  const [adding, setAdding] = useState(false);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, start] = useTransition();
  const list = useMemo(() => {
    const n = norm(q);
    return spots
      .filter((s) => (zone === 'todo' || s.zone === zone) && (!n || norm(s.name).includes(n)))
      .sort((a, b) => (rowOf.get(b.id)?.people ?? 0) - (rowOf.get(a.id)?.people ?? 0) || a.name.localeCompare(b.name));
  }, [spots, q, zone, rowOf]);

  if (adding) {
    return (
      <Sheet title="Añadir discoteca" onClose={onClose}>
        <div className="plnew">
          <p className="small">Acerca el mapa y toca el sitio exacto de la discoteca. Si ya la había añadido alguien, usaremos esa.</p>
          <GCMap spots={spots.map((s) => ({ id: s.id, name: s.name, lat: s.lat, lng: s.lng }))} zone={zone} addMode point={point} onPoint={setPoint} />
          <input className="plnew-i" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre de la discoteca" maxLength={80} />
          {err && <p className="plerr">{err}</p>}
          <button
            type="button"
            className="btn acc wide"
            disabled={busy}
            onClick={() => {
              if (!point) return setErr('Toca en el mapa dónde está.');
              if (name.trim().length < 2) return setErr('Escribe su nombre.');
              setErr('');
              start(async () => {
                const r = await addVenue(name, point.lat, point.lng);
                if (!r.ok) setErr(r.error);
                else if (r.venue) onAdded({ ...r.venue, zone: zoneOf(r.venue.lat, r.venue.lng), featured: false, promo: '' });
              });
            }}
          >
            {busy ? 'Añadiendo…' : 'Añadir'}
          </button>
          <button type="button" className="plmissing" onClick={() => setAdding(false)}>Volver a la lista</button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title={`¿Dónde vas ${phrase}?`} onClose={onClose}>
      <label className="plsearch"><Icon name="search" size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar discoteca" aria-label="Buscar discoteca" /></label>
      <div className="sl-zones in">
        {ZONES.map((z) => <button key={z.id} type="button" className={z.id === zone ? 'on' : ''} onClick={() => setZone(z.id)}>{z.label}</button>)}
      </div>
      <ul className="pllist">
        {list.map((s) => {
          const n = rowOf.get(s.id)?.people ?? 0;
          return (
            <li key={s.id}>
              <button type="button" onClick={() => onPick(s.id)}>
                <span className="pll-t"><b>{s.name}</b><small>{zoneLabel(s.zone as ZoneId)}</small></span>
                {n > 0 && <span className="pll-n">{n} {n === 1 ? 'va' : 'van'}</span>}
              </button>
            </li>
          );
        })}
        {list.length === 0 && <li className="pll-empty">No encontramos «{q}». Puedes añadirla tú.</li>}
      </ul>
      <button type="button" className="plmissing" onClick={() => setAdding(true)}>¿No sale la tuya? <b>Márcala en el mapa</b></button>
    </Sheet>
  );
}
