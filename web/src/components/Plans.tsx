'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { addVenue, clearPlan, savePlan, setPlanVisibility, type Vis } from '@/app/(app)/panel/actions';
import { CITIES, fmtKm, kmBetween, norm, RADII, type Place, type Venue } from '@/lib/geo';
import { addDays, nightChip, nightPhrase } from '@/lib/plans';
import { createClient } from '@/lib/supabase/client';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { Sheet } from './Sheet';
import type { MapPin } from './VenueMap';

const VenueMap = dynamic(() => import('./VenueMap').then((m) => m.VenueMap), { ssr: false, loading: () => <div className="vmap loading" /> });

export type MyPlan = { night: string; vis: Vis; venue: Venue };
type Near = Venue & { km: number };
type Person = { name: string; photo: string | null; handle: string };
type Row = { venue_id: string; name: string; lat: number; lng: number; km: number; people: number; mine: boolean; names: Person[] };

export const VIS_LABEL: Record<Vis, { t: string; d: string }> = {
  all: { t: 'Todo el mundo', d: 'Tu nombre sale en la lista de esa discoteca' },
  friends: { t: 'Mis amigos de la Liga', d: 'Los demás solo te ven como un número' },
  anon: { t: 'Nadie', d: 'Solo sumas al número de gente que va' },
};

const LS = { loc: 'vy-loc', km: 'vy-km', vis: 'vy-vis' };
const read = <T,>(k: string, d: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : d;
  } catch {
    return d;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};

/** "Ana", "Ana y Leo", "Ana, Leo y 12 más" (los que no enseñan su nombre cuentan en "más"). */
function names(ps: Person[], hidden = 0): string {
  const n = ps.map((p) => p.name);
  const rest = Math.max(0, n.length - 2) + hidden;
  if (!rest) return n.join(' y ');
  return `${n.slice(0, 2).join(', ')} y ${rest} más`;
}

/** "¿Dónde salís?": eliges tu discoteca de una lista o del mapa y ves a cuántos van a cada una cerca de ti. */
export function Plans({ today, start, mine, hasLeague }: { today: string; start: string; mine: MyPlan[]; hasLeague: boolean }) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)), [today]);
  const [sel, setSel] = useState(days.includes(start) ? start : today);
  const [plans, setPlans] = useState<Record<string, { venue: Venue; vis: Vis }>>(() => Object.fromEntries(mine.map((p) => [p.night, { venue: p.venue, vis: p.vis }])));
  const [loc, setLoc] = useState<Place | null>(null);
  const [km, setKm] = useState<number>(10);
  const [defVis, setDefVis] = useState<Vis>('friends');
  const [near, setNear] = useState<Near[] | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [view, setView] = useState<'lista' | 'mapa'>('lista');
  const [picker, setPicker] = useState(false);
  const [zone, setZone] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [pending, startT] = useTransition();
  const [tick, setTick] = useState(0);

  // Preferencias guardadas en este móvil (la ubicación nunca se guarda en el servidor).
  useEffect(() => {
    const l = read<Place | null>(LS.loc, null);
    const k = read<number>(LS.km, 10);
    const v = read<Vis>(LS.vis, 'friends');
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoc(l);
    setKm(RADII.includes(k as (typeof RADII)[number]) ? k : 10);
    setDefVis(['anon', 'friends', 'all'].includes(v) ? v : 'friends');
  }, []);

  // Discotecas cercanas (para elegir y para el mapa).
  useEffect(() => {
    if (!loc) return;
    let dead = false;
    fetch(`/api/venues?lat=${loc.lat.toFixed(3)}&lng=${loc.lng.toFixed(3)}`)
      .then((r) => (r.ok ? r.json() : { venues: [] }))
      .then((j: { venues: Near[] }) => !dead && setNear(j.venues ?? []))
      .catch(() => !dead && setNear([]));
    return () => {
      dead = true;
    };
  }, [loc]);

  // Cuánta gente va a cada discoteca esa noche en el radio elegido (directo a la base de datos).
  useEffect(() => {
    if (!loc) return;
    let dead = false;
    createClient()
      .rpc('night_venues', { p_night: sel, p_lat: loc.lat, p_lng: loc.lng, p_km: km })
      .then(({ data, error }) => {
        if (dead) return;
        setRows(error ? [] : ((data ?? []) as Row[]));
      });
    return () => {
      dead = true;
    };
  }, [loc, km, sel, tick]);

  const my = plans[sel];
  const phrase = nightPhrase(sel, today);
  const here = loc?.label ?? 'tu zona';

  const pins = useMemo<MapPin[]>(() => {
    const m = new Map<string, MapPin>();
    for (const v of near ?? []) if (!loc || v.km <= km) m.set(v.id, { id: v.id, name: v.name, lat: v.lat, lng: v.lng });
    for (const r of rows ?? []) m.set(r.venue_id, { id: r.venue_id, name: r.name, lat: r.lat, lng: r.lng, count: r.people, mine: r.mine });
    return [...m.values()];
  }, [near, rows, km, loc]);

  const chooseLoc = (p: Place) => {
    setLoc(p);
    write(LS.loc, p);
    setNear(null);
    setRows(null);
    setZone(false);
  };
  const chooseKm = (k: number) => {
    setKm(k);
    write(LS.km, k);
  };

  const go = useCallback(
    (venue: Venue, vis: Vis) => {
      const night = sel;
      const before = plans[night];
      setErr('');
      setPlans((p) => ({ ...p, [night]: { venue, vis } }));
      setPicker(false);
      setFocus(null);
      setDefVis(vis);
      write(LS.vis, vis);
      startT(async () => {
        const r = await savePlan(night, venue, vis);
        if (!r.ok) {
          setErr(r.error);
          setPlans((p) => {
            const n = { ...p };
            if (before) n[night] = before;
            else delete n[night];
            return n;
          });
        } else if (r.venue) setPlans((p) => ({ ...p, [night]: { venue: r.venue!, vis } }));
        setTick((t) => t + 1);
      });
    },
    [sel, plans],
  );

  function changeVis(vis: Vis) {
    const night = sel;
    if (!plans[night]) return;
    setPlans((p) => ({ ...p, [night]: { ...p[night], vis } }));
    setDefVis(vis);
    write(LS.vis, vis);
    startT(async () => {
      const r = await setPlanVisibility(night, vis);
      if (!r.ok) setErr(r.error);
    });
  }

  function drop() {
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
      setTick((t) => t + 1);
    });
  }

  const focused = focus ? rows?.find((r) => r.venue_id === focus) ?? null : null;
  const focusedVenue: Venue | null = focused
    ? { id: focused.venue_id, name: focused.name, lat: focused.lat, lng: focused.lng }
    : focus
      ? (near ?? []).find((v) => v.id === focus) ?? null
      : null;

  return (
    <section className="plans" id="planes">
      <div className="plhead">
        <div>
          <h2>¿Dónde salís?</h2>
          <small>Mira a qué discoteca va la gente cerca de ti</small>
        </div>
        <Icon name="pin" />
      </div>

      {!loc ? (
        <ZonePick onPick={chooseLoc} />
      ) : (
        <>
          <div className="plzone">
            <button type="button" className="plzone-b" onClick={() => setZone(true)}>
              <Icon name="pin" size={15} />{here}<Icon name="chev" size={14} />
            </button>
            <div className="plkm" role="radiogroup" aria-label="Radio">
              {RADII.map((k) => (
                <button key={k} type="button" role="radio" aria-checked={k === km} className={k === km ? 'on' : ''} onClick={() => chooseKm(k)}>{k} km</button>
              ))}
            </div>
          </div>

          <div className="pldays" role="tablist">
            {days.map((d) => (
              <button key={d} type="button" role="tab" aria-selected={d === sel} className={`plday${d === sel ? ' on' : ''}${plans[d] ? ' mine' : ''}`} onClick={() => { setSel(d); setErr(''); setFocus(null); }}>
                {nightChip(d, today)}
              </button>
            ))}
          </div>

          {my ? (
            <div className="plmine">
              <div className="plmine-r">
                <span className="plmine-ic">🎉</span>
                <span className="plmine-t"><small>Tú {phrase}</small><b>{my.venue.name}</b></span>
                <button type="button" className="plbtn" onClick={() => setPicker(true)}>Cambiar</button>
                <button type="button" className="plx" aria-label="Quitar mi plan" onClick={drop} disabled={pending}><Icon name="close" size={16} /></button>
              </div>
              <VisPick value={my.vis} onChange={changeVis} compact hasLeague={hasLeague} />
            </div>
          ) : (
            <button type="button" className="plpick" onClick={() => setPicker(true)}>
              <span className="plpick-ic"><Icon name="pin" /></span>
              <span><b>¿A qué discoteca vas {phrase}?</b><small>Elígela de la lista o en el mapa</small></span>
              <Icon name="chev" />
            </button>
          )}
          {err && <p className="plerr" role="alert">{err}</p>}

          <div className="plsub">
            <h3>{phrase[0].toUpperCase() + phrase.slice(1)} a {km} km</h3>
            <div className="plseg" role="tablist">
              <button type="button" role="tab" aria-selected={view === 'lista'} className={view === 'lista' ? 'on' : ''} onClick={() => setView('lista')}><Icon name="list" size={15} />Lista</button>
              <button type="button" role="tab" aria-selected={view === 'mapa'} className={view === 'mapa' ? 'on' : ''} onClick={() => setView('mapa')}><Icon name="pin" size={15} />Mapa</button>
            </div>
          </div>

          {view === 'mapa' && (
            <div className="plmap">
              <VenueMap center={loc} km={km} pins={pins} selected={focus} onPick={setFocus} />
              {focusedVenue && (
                <VenueCard
                  v={focusedVenue}
                  row={focused}
                  km={kmBetween(loc, focusedVenue)}
                  mine={my?.venue.id === focusedVenue.id}
                  pending={pending}
                  onGo={() => go(focusedVenue, my?.vis ?? defVis)}
                  onClose={() => setFocus(null)}
                />
              )}
            </div>
          )}

          {view === 'lista' && (rows === null ? (
            <div className="plskel" aria-hidden><span /><span /><span /></div>
          ) : rows.length > 0 ? (
            <ul className="plgroups">
              {rows.map((r) => {
                const me = my?.venue.id === r.venue_id;
                const others = Math.max(0, r.people - r.names.length - (r.mine ? 1 : 0));
                return (
                  <li key={r.venue_id} className={me ? 'me' : ''}>
                    <span className="plg-n"><b>{r.people}</b><small>{r.people === 1 ? 'va' : 'van'}</small></span>
                    <div className="plg-t">
                      <b>{r.name}</b>
                      <small>
                        {fmtKm(r.km)}
                        {r.names.length > 0 && <> · {names(r.names, others)}</>}
                        {me && ' · tú también'}
                      </small>
                      {r.names.length > 0 && (
                        <span className="plg-faces">{r.names.slice(0, 5).map((p) => <Avatar key={p.handle} name={p.name} photoUrl={p.photo} />)}</span>
                      )}
                    </div>
                    {me ? (
                      <span className="plg-ok"><Icon name="check" size={16} /></span>
                    ) : (
                      <button type="button" className="plbtn go" disabled={pending} onClick={() => go({ id: r.venue_id, name: r.name, lat: r.lat, lng: r.lng }, my?.vis ?? defVis)}>Me apunto</button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="plempty">
              Nadie ha dicho aún dónde sale {phrase} a menos de {km} km. Apúntate y serás el primero en aparecer.
              {!hasLeague && <> Para ver los nombres de tus amigos, <Link href="/liga">cread una liga</Link>.</>}
            </p>
          ))}
        </>
      )}

      {picker && loc && (
        <Picker
          loc={loc}
          km={km}
          near={near}
          rows={rows ?? []}
          current={my?.venue.id ?? null}
          vis={my?.vis ?? defVis}
          hasLeague={hasLeague}
          phrase={phrase}
          onClose={() => setPicker(false)}
          onGo={go}
        />
      )}
      {zone && (
        <Sheet title="¿Por dónde sales?" onClose={() => setZone(false)}>
          <ZonePick onPick={chooseLoc} />
        </Sheet>
      )}
    </section>
  );
}

/** Elegir zona: ubicación del móvil o una ciudad. */
function ZonePick({ onPick }: { onPick: (p: Place) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const locate = () => {
    if (!navigator.geolocation) {
      setMsg('Tu navegador no permite usar la ubicación. Elige tu ciudad.');
      return;
    }
    setBusy(true);
    setMsg('');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setBusy(false);
        onPick({ lat: Math.round(p.coords.latitude * 1000) / 1000, lng: Math.round(p.coords.longitude * 1000) / 1000, label: 'Cerca de ti' });
      },
      () => {
        setBusy(false);
        setMsg('No hemos podido saber dónde estás. Elige tu ciudad.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 },
    );
  };
  return (
    <div className="plzonepick">
      <button type="button" className="btn acc wide" onClick={locate} disabled={busy}><Icon name="pin" />{busy ? 'Buscando…' : 'Usar mi ubicación'}</button>
      <p className="small mute">Tu ubicación no se guarda ni la ve nadie: solo sirve para enseñarte las discotecas de alrededor.</p>
      {msg && <p className="plerr">{msg}</p>}
      <div className="plcities">
        {CITIES.map((c) => <button key={c.label} type="button" onClick={() => onPick(c)}>{c.label}</button>)}
      </div>
    </div>
  );
}

function VisPick({ value, onChange, compact = false, hasLeague }: { value: Vis; onChange: (v: Vis) => void; compact?: boolean; hasLeague: boolean }) {
  const opts: Vis[] = ['all', 'friends', 'anon'];
  return (
    <div className={`plvis${compact ? ' compact' : ''}`}>
      <span className="plvis-k">¿Quién ve tu nombre?</span>
      <div className="plvis-o" role="radiogroup">
        {opts.map((v) => (
          <button key={v} type="button" role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
            {VIS_LABEL[v].t}
          </button>
        ))}
      </div>
      {!compact && <small className="plvis-d">{VIS_LABEL[value].d}{value === 'friends' && !hasLeague ? '. Aún no estás en ninguna liga.' : '.'}</small>}
    </div>
  );
}

function VenueCard({ v, row, km, mine, pending, onGo, onClose }: { v: Venue; row: Row | null; km: number; mine: boolean; pending: boolean; onGo: () => void; onClose: () => void }) {
  return (
    <div className="plvc">
      <div className="plvc-t">
        <b>{v.name}</b>
        <small>{fmtKm(km)} · {row ? `${row.people} ${row.people === 1 ? 'persona va' : 'personas van'}` : 'Aún no va nadie de Vayro'}</small>
        {row && row.names.length > 0 && <small>{names(row.names, Math.max(0, row.people - row.names.length - (row.mine ? 1 : 0)))}</small>}
      </div>
      {mine ? <span className="plg-ok"><Icon name="check" size={16} /></span> : <button type="button" className="plbtn go" onClick={onGo} disabled={pending}>Me apunto</button>}
      <button type="button" className="plvc-x" onClick={onClose} aria-label="Cerrar"><Icon name="close" size={14} /></button>
    </div>
  );
}

/** Hoja para elegir discoteca: buscador con la lista por cercanía, mapa, y añadir la que falte. */
function Picker({
  loc, km, near, rows, current, vis: vis0, hasLeague, phrase, onClose, onGo,
}: {
  loc: Place; km: number; near: Near[] | null; rows: Row[]; current: string | null; vis: Vis; hasLeague: boolean; phrase: string;
  onClose: () => void; onGo: (v: Venue, vis: Vis) => void;
}) {
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<'lista' | 'mapa' | 'nueva'>('lista');
  const [chosen, setChosen] = useState<Venue | null>(null);
  const [vis, setVis] = useState<Vis>(vis0);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [adding, startAdd] = useTransition();

  const count = useMemo(() => new Map(rows.map((r) => [r.venue_id, r.people])), [rows]);
  const list = useMemo(() => {
    const all: Near[] = [...(near ?? [])];
    for (const r of rows) if (!all.some((v) => v.id === r.venue_id)) all.push({ id: r.venue_id, name: r.name, lat: r.lat, lng: r.lng, km: r.km });
    const n = norm(q);
    const f = n ? all.filter((v) => norm(v.name).includes(n)) : all.filter((v) => v.km <= Math.max(km, 10));
    return f.sort((a, b) => (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0) || a.km - b.km).slice(0, 80);
  }, [near, rows, q, km, count]);
  const pins = useMemo<MapPin[]>(() => (near ?? []).map((v) => ({ id: v.id, name: v.name, lat: v.lat, lng: v.lng, count: count.get(v.id) })), [near, count]);

  function add() {
    if (!point) return setErr('Toca el mapa donde está la discoteca.');
    if (name.trim().length < 2) return setErr('Escribe su nombre.');
    setErr('');
    startAdd(async () => {
      const r = await addVenue(name, point.lat, point.lng);
      if (!r.ok) setErr(r.error);
      else if (r.venue) setChosen(r.venue);
    });
  }

  if (chosen) {
    return (
      <Sheet title="Confirma tu plan" onClose={onClose}>
        <div className="plconf">
          <p className="plconf-v"><span>🎉</span><span><small>Vas {phrase} a</small><b>{chosen.name}</b></span></p>
          <VisPick value={vis} onChange={setVis} hasLeague={hasLeague} />
          <button type="button" className="btn acc wide" onClick={() => onGo(chosen, vis)}>Apuntarme</button>
          <button type="button" className="btn ghost wide" onClick={() => setChosen(null)}>Elegir otra</button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title="Elige tu discoteca" onClose={onClose}>
      <div className="plseg wide" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'lista'} className={mode === 'lista' ? 'on' : ''} onClick={() => setMode('lista')}><Icon name="list" size={15} />Lista</button>
        <button type="button" role="tab" aria-selected={mode === 'mapa'} className={mode === 'mapa' ? 'on' : ''} onClick={() => setMode('mapa')}><Icon name="pin" size={15} />Mapa</button>
      </div>

      {mode === 'lista' && (
        <>
          <label className="plsearch"><Icon name="search" size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar discoteca" aria-label="Buscar discoteca" /></label>
          {near === null ? (
            <div className="plskel" aria-hidden><span /><span /><span /></div>
          ) : (
            <ul className="pllist">
              {list.map((v) => {
                const n = count.get(v.id) ?? 0;
                return (
                  <li key={v.id}>
                    <button type="button" className={v.id === current ? 'on' : ''} onClick={() => setChosen(v)}>
                      <span className="pll-t"><b>{v.name}</b><small>{fmtKm(v.km)}</small></span>
                      {n > 0 && <span className="pll-n">{n} {n === 1 ? 'va' : 'van'}</span>}
                      {v.id === current && <Icon name="check" size={16} />}
                    </button>
                  </li>
                );
              })}
              {list.length === 0 && <li className="pll-empty">{q ? `No encontramos «${q}» por aquí.` : 'No conocemos discotecas en esta zona todavía.'}</li>}
            </ul>
          )}
        </>
      )}

      {mode === 'mapa' && (
        <div className="plmap in">
          <VenueMap center={loc} km={km} pins={pins} selected={current} onPick={(id) => { const v = (near ?? []).find((x) => x.id === id); if (v) setChosen(v); }} />
          <p className="small mute">Toca una discoteca para elegirla.</p>
        </div>
      )}

      {mode === 'nueva' && (
        <div className="plnew">
          <p className="small">Toca en el mapa el sitio exacto y escribe el nombre. Si alguien ya la añadió, usaremos esa.</p>
          <div className="plmap in">
            <VenueMap center={loc} km={Math.min(km, 5)} pins={pins} addMode point={point} onPoint={setPoint} />
          </div>
          <input className="plnew-i" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre de la discoteca" maxLength={80} />
          {err && <p className="plerr">{err}</p>}
          <button type="button" className="btn acc wide" onClick={add} disabled={adding}>{adding ? 'Añadiendo…' : 'Añadir y elegir'}</button>
        </div>
      )}

      {mode !== 'nueva' ? (
        <button type="button" className="plmissing" onClick={() => setMode('nueva')}>¿No sale la tuya? <b>Márcala en el mapa</b></button>
      ) : (
        <button type="button" className="plmissing" onClick={() => setMode('lista')}>Volver a la lista</button>
      )}
    </Sheet>
  );
}
