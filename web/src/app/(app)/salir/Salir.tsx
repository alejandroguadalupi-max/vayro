'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { StoryRow, StoryViewer, type FeedItem, type Who } from '@/components/Stories';
import type { Spot as MapSpot } from '@/components/GCMap';
import { directions, LPA_CENTER, LPA_KM, type ZoneId } from '@/lib/gc';
import { norm, type Venue } from '@/lib/geo';
import { addDays, nightChip, nightPhrase } from '@/lib/plans';
import { createClient } from '@/lib/supabase/client';
import { acceptConsent, blockPerson, clearPlan, reportPerson, savePlan, setPlanVisibility, type Vis } from './actions';

const GCMap = dynamic(() => import('@/components/GCMap').then((m) => m.GCMap), { ssr: false, loading: () => <div className="gcm loading" /> });

export type Spot = Venue & { zone: string; featured: boolean; promo: string; tickets_url: string; addr: string };
export type WeekRow = { night: string; venue_id: string; people: number };
export type MyPlan = { night: string; vis: Vis; venue: Venue };
export type Friend = { profile_id: string; name: string; photo_url: string | null; night: string; venue_id: string; venue: string };
/** Quien va y te deja ver su nombre. `st` = ha subido estados hoy. */
type Person = { id?: string; name: string; photo: string | null; handle: string; st?: boolean };
export type NightRow = { venue_id: string; name: string; lat: number; lng: number; km: number; people: number; mine: boolean; names: Person[] };
/** Alguien con quien os habéis dado ❤️ los dos y sale esa noche. */
export type Crush = { profile_id: string; name: string; photo_url: string | null; venue_id: string; venue: string; together: boolean };

const ZONE: ZoneId = 'lpa';

const VIS: { id: Vis; t: string; d: string }[] = [
  { id: 'all', t: 'Con mi nombre', d: 'Te ven con nombre y foto quienes también van a esa discoteca (y tu Liga)' },
  { id: 'friends', t: 'Solo mi Liga', d: 'Tus amigos de la Liga te ven; para los demás eres un número más' },
  { id: 'anon', t: 'Incógnito', d: 'Solo sumas al número. Salvo coincidencia secreta: alguien con quien os hayáis dado ❤️ los dos y vaya al mismo sitio' },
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
  today, start, focus, spots, week, mine, friends, hasLeague, initialNight, feed, me, consented, ready,
}: {
  today: string; start: string; focus: string | null; spots: Spot[]; week: WeekRow[]; mine: MyPlan[]; friends: Friend[];
  hasLeague: boolean; initialNight: { night: string; rows: NightRow[]; crush: Crush[] }; feed: FeedItem[]; me: Who; consented: boolean; ready: boolean;
}) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)), [today]);
  const [sel, setSel] = useState(start);
  const zone = ZONE;
  const [cache, setCache] = useState<Record<string, NightRow[]>>({ [initialNight.night]: initialNight.rows });
  const [crushes, setCrushes] = useState<Record<string, Crush[]>>({ [initialNight.night]: initialNight.crush });
  const [weekRows, setWeekRows] = useState(week);
  const [plans, setPlans] = useState<Record<string, { venue: Venue; vis: Vis }>>(() => Object.fromEntries(mine.map((p) => [p.night, { venue: p.venue, vis: p.vis }])));
  const [open, setOpen] = useState<string | null>(focus);
  const [picker, setPicker] = useState(false);
  const [all, setAll] = useState(false);
  const [vis, setVis] = useState<Vis>('friends');
  const [err, setErr] = useState('');
  const [consent, setConsent] = useState(consented);
  const [asking, setAsking] = useState<null | { venue: Venue; v: Vis }>(null);
  const [story, setStory] = useState<Who | null>(null);
  const [person, setPerson] = useState<Person | null>(null);
  const [pending, startT] = useTransition();
  const sb = useRef<ReturnType<typeof createClient> | null>(null);
  const db = () => (sb.current ??= createClient());

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVis(readVis());
  }, []);

  const loadNight = useCallback(async (night: string) => {
    const [nv, cr] = await Promise.all([
      db().rpc('night_venues', { p_night: night, p_lat: LPA_CENTER.lat, p_lng: LPA_CENTER.lng, p_km: LPA_KM }),
      db().rpc('night_crush', { p_night: night }),
    ]);
    if (!nv.error) setCache((c) => ({ ...c, [night]: (nv.data ?? []) as NightRow[] }));
    if (!cr.error) setCrushes((c) => ({ ...c, [night]: (cr.data ?? []) as Crush[] }));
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

  const allSpots = spots;
  const byId = useMemo(() => new Map(allSpots.map((s) => [s.id, s])), [allSpots]);
  // Solo Las Palmas: lo que queda fuera no cuenta (ni en el número ni en el ranking).
  const rows = useMemo(() => cache[sel]?.filter((r) => byId.has(r.venue_id)), [cache, sel, byId]);
  const crush = crushes[sel] ?? [];
  const tickets = useMemo(() => allSpots.filter((s) => s.tickets_url), [allSpots]);
  const rowOf = useMemo(() => new Map((rows ?? []).map((r) => [r.venue_id, r])), [rows]);
  const my = plans[sel];
  const phrase = nightPhrase(sel, today);
  const Phrase = phrase[0].toUpperCase() + phrase.slice(1);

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

  const top = useMemo(() => [...(rows ?? [])]
    .sort((a, b) => b.people - a.people)
    .slice(0, 10), [rows]);

  const go = (venue: Venue, v: Vis = my?.vis ?? vis) => {
    // La primera vez que sales con tu nombre, lo aceptas expresamente (+18).
    if (v !== 'anon' && !consent) {
      setAsking({ venue, v });
      return;
    }
    goNow(venue, v);
  };

  const goNow = (venue: Venue, v: Vis) => {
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
    if (plans[night] && v !== 'anon' && !consent) {
      setAsking({ venue: plans[night].venue, v });
      return;
    }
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
        <p className="hkick"><Icon name="pin" size={14} /> Las Palmas de Gran Canaria</p>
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

      {crush.map((c) => (
        <button key={c.profile_id} type="button" className="sl-crush" onClick={() => setOpen(c.venue_id)}>
          <Avatar name={c.name} photoUrl={c.photo_url} />
          <span>
            <b>💘 {c.together ? `Coincidencia: ${c.name} también va a ${c.venue}` : `${c.name} va a ${c.venue} ${phrase}`}</b>
            <small>Os habéis dado ❤️ los dos. {c.together ? 'Nadie más lo sabe.' : '¿Te apuntas?'}</small>
          </span>
        </button>
      ))}

      <StoryRow feed={feed} me={me} venues={allSpots.map((s) => ({ id: s.id, name: s.name }))} defaultVenue={plans[today]?.venue.id ?? null} />

      {tickets.map((t) => (
        <div key={t.id} className="sl-tix">
          <button type="button" className="sl-tix-t" onClick={() => setOpen(t.id)}>
            <span className="sl-tix-ic">🎟️</span>
            <span><b>Entradas para {t.name}</b><small>{t.promo || 'Compra tu entrada antes de ir'}</small></span>
          </button>
          <a className="btn acc sm" href={t.tickets_url} target="_blank" rel="noopener sponsored">Comprar</a>
        </div>
      ))}

      <div className="sl-map">
        <GCMap spots={mapSpots} selected={open} onPick={setOpen} zone={zone} tall />
        <span className="sl-legend"><i className="dot" /> Discoteca <i className="dot has" /> Va gente</span>
      </div>

      <section className="sl-sec">
        <h2>{Phrase} en Las Palmas</h2>
        {rows === undefined ? (
          <div className="plskel" aria-hidden><span /><span /><span /></div>
        ) : top.length === 0 ? (
          <p className="plempty">Aún nadie ha dicho dónde sale {phrase}. Apúntate y serás el primero: los demás lo verán en el mapa.</p>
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
                      <small>{s?.tickets_url ? '🎟️ Entradas · ' : ''}{r.names.length > 0 ? who(r.names, hidden) : r.mine ? '' : 'Apúntate para ver quién va'}{me && (r.names.length ? ' · tú también' : 'Vas tú')}</small>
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
          Todas las discotecas de Las Palmas ({allSpots.length}) <Icon name="chev" size={14} />
        </button>
        {all && (
          <ul className="pllist sl-all">
            {[...allSpots].sort((a, b) => (rowOf.get(b.id)?.people ?? 0) - (rowOf.get(a.id)?.people ?? 0) || a.name.localeCompare(b.name)).map((s) => {
              const n = rowOf.get(s.id)?.people ?? 0;
              return (
                <li key={s.id}>
                  <button type="button" className={my?.venue.id === s.id ? 'on' : ''} onClick={() => setOpen(s.id)}>
                    <span className="pll-t"><b>{s.name}{s.tickets_url ? ' 🎟️' : ''}</b><small>{s.addr || 'Las Palmas'}</small></span>
                    {n > 0 && <span className="pll-n">{n} {n === 1 ? 'va' : 'van'}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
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
          crush={crush.filter((c) => c.venue_id === openSpot.id)}
          onPerson={setPerson}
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
          onClose={() => setPicker(false)}
        />
      )}

      {asking && (
        <Consent
          vis={asking.v}
          onOk={async () => {
            const r = await acceptConsent();
            if (!r.ok) {
              setErr(r.error);
              setAsking(null);
              return;
            }
            setConsent(true);
            const a = asking;
            setAsking(null);
            if (plans[sel]?.venue.id === a.venue.id) {
              // Solo cambiaba la visibilidad del plan que ya tenía.
              setPlans((p) => ({ ...p, [sel]: { ...p[sel], vis: a.v } }));
              setVis(a.v);
              startT(async () => {
                const x = await setPlanVisibility(sel, a.v);
                if (!x.ok) setErr(x.error);
                await loadNight(sel);
              });
            } else {
              goNow(a.venue, a.v);
            }
          }}
          onAnon={() => {
            const a = asking;
            setAsking(null);
            if (plans[sel]?.venue.id === a.venue.id) changeVis('anon');
            else go(a.venue, 'anon');
          }}
          onClose={() => setAsking(null)}
        />
      )}

      {person && (
        <PersonSheet
          p={person}
          venue={openSpot?.name ?? ''}
          onStory={() => {
            const p = person;
            setPerson(null);
            if (p.id) setStory({ id: p.id, name: p.name, photo: p.photo });
          }}
          onClose={() => setPerson(null)}
        />
      )}

      {story && <StoryViewer who={story} mine={story.id === me.id} onClose={() => setStory(null)} />}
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

/** Ficha de una discoteca: entradas, quién va (si tú también vas), la semana, apuntarse, cómo llegar y compartir. */
function VenueSheet({
  spot, row, week, phrase, mine, otherPlan, vis, onVis, pending, friends, crush, onGo, onDrop, onShare, onPerson, err, onClose,
}: {
  spot: Spot; row: NightRow | null; week: { d: string; label: string; n: number; on: boolean }[]; phrase: string; mine: boolean; otherPlan: string | null;
  vis: Vis; onVis: (v: Vis) => void; pending: boolean; friends: Friend[]; crush: Crush[]; onGo: () => void; onDrop: () => void; onShare: () => void;
  onPerson: (p: Person) => void; err: string; onClose: () => void;
}) {
  const n = row?.people ?? 0;
  const people = row?.names ?? [];
  const hidden = row ? Math.max(0, row.people - people.length - (row.mine ? 1 : 0)) : 0;
  const max = Math.max(1, ...week.map((w) => w.n));
  return (
    <Sheet title={spot.name} onClose={onClose}>
      <div className="vs">
        <p className="vs-k">{spot.addr || 'Las Palmas'}{spot.featured && <span className="vs-feat">Destacada</span>}</p>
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

        {crush.map((c) => <p key={c.profile_id} className="vs-crush">💘 {c.name} también va. Os habéis dado ❤️ los dos.</p>)}

        {people.length > 0 ? (
          <>
            <ul className="vs-ppl" aria-label="Quién va">
              {people.map((p, k) => (
                <li key={p.id ?? p.handle ?? k}>
                  <button type="button" className={p.st ? 'st' : ''} onClick={() => onPerson(p)} aria-label={p.name}>
                    <span className="vs-pav"><Avatar name={p.name} photoUrl={p.photo} size="md" /></span>
                    <small>{p.name}</small>
                  </button>
                </li>
              ))}
              {hidden > 0 && <li className="vs-more"><span>+{hidden}</span><small>más</small></li>}
            </ul>
            {people.some((p) => p.st) && <p className="vs-hint">Los del círculo de color han subido estados: tócalos para verlos.</p>}
          </>
        ) : n > 0 && !mine ? (
          <p className="vs-lock"><Icon name="lock" size={14} /> Apúntate para ver quién va. Solo quienes van a {spot.name} ven los nombres de los demás.</p>
        ) : n > 0 ? (
          <p className="small mute">{n === 1 ? 'De momento solo vas tú. Comparte tu plan y que se apunten.' : 'Los demás van en incógnito o solo para su Liga.'}</p>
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

/** Buscar discoteca de Las Palmas. Las discotecas las cargamos nosotros: no se pueden añadir. */
function Picker({ spots, rowOf, phrase, onPick, onClose }: {
  spots: Spot[]; rowOf: Map<string, NightRow>; phrase: string; onPick: (id: string) => void; onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const n = norm(q);
    return spots
      .filter((s) => !n || norm(s.name).includes(n))
      .sort((a, b) => (rowOf.get(b.id)?.people ?? 0) - (rowOf.get(a.id)?.people ?? 0) || Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name));
  }, [spots, q, rowOf]);

  return (
    <Sheet title={`¿Dónde vas ${phrase}?`} onClose={onClose}>
      <label className="plsearch"><Icon name="search" size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar discoteca" aria-label="Buscar discoteca" /></label>
      <ul className="pllist">
        {list.map((s) => {
          const n = rowOf.get(s.id)?.people ?? 0;
          return (
            <li key={s.id}>
              <button type="button" onClick={() => onPick(s.id)}>
                <span className="pll-t"><b>{s.name}{s.tickets_url ? ' 🎟️' : ''}</b><small>{s.addr || 'Las Palmas'}</small></span>
                {n > 0 && <span className="pll-n">{n} {n === 1 ? 'va' : 'van'}</span>}
              </button>
            </li>
          );
        })}
        {list.length === 0 && <li className="pll-empty">No encontramos «{q}» en Las Palmas.</li>}
      </ul>
    </Sheet>
  );
}

/** La primera vez que sales con tu nombre: qué se ve y a quién. Aceptarlo es obligatorio (+18). */
function Consent({ vis, onOk, onAnon, onClose }: { vis: Vis; onOk: () => Promise<void>; onAnon: () => void; onClose: () => void }) {
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title="Antes de salir con tu nombre" onClose={onClose}>
      <ul className="howto">
        <li><span>👀</span><span>{vis === 'all' ? <><b>Te verán con tu nombre y tu foto</b> quienes también se apunten a esa discoteca esa noche, y tus amigos de la Liga.</> : <><b>Solo te verán tus amigos de la Liga</b>, con tu nombre y tu foto.</>}</span></li>
        <li><span>🔢</span><span>El resto de la gente solo ve <b>cuántos</b> van, nunca quién.</span></li>
        <li><span>💘</span><span>Si tú y alguien os habéis dado ❤️ los dos, veréis a dónde va el otro.</span></li>
        <li><span>🕶️</span><span>Puedes pasar a <b>incógnito</b> o borrar tu plan cuando quieras. Se borra solo a los 7 días.</span></li>
        <li><span>🚩</span><span>Si alguien te molesta, tócale en la lista para <b>bloquearle o denunciarle</b>.</span></li>
      </ul>
      <label className="pt-consent"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} /><span>Tengo 18 años o más y acepto salir en la lista con mi nombre y mi foto.</span></label>
      <div className="row" style={{ marginTop: 12 }}>
        <button type="button" className="btn acc" disabled={!adult || busy} onClick={async () => { setBusy(true); await onOk(); setBusy(false); }}>{busy ? 'Guardando…' : 'Aceptar y apuntarme'}</button>
        <button type="button" className="btn ghost" onClick={onAnon}>Ir en incógnito</button>
      </div>
    </Sheet>
  );
}

/** Tocar a alguien de la lista: ver sus estados, bloquearle o denunciarle. */
function PersonSheet({ p, venue, onStory, onClose }: { p: Person; venue: string; onStory: () => void; onClose: () => void }) {
  const [mode, setMode] = useState<'menu' | 'report' | 'done'>('menu');
  const [why, setWhy] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, start] = useTransition();
  return (
    <Sheet title={p.name} onClose={onClose}>
      <div className="ps-who">
        <Avatar name={p.name} photoUrl={p.photo} size="lg" />
        <small>Va a {venue}</small>
      </div>
      {mode === 'done' ? (
        <p className="notice" role="status">{msg}</p>
      ) : mode === 'report' ? (
        <div className="stack" style={{ gap: 10 }}>
          <textarea className="in" rows={3} maxLength={300} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Cuéntanos qué ha pasado (opcional)" />
          <button type="button" className="btn acc" disabled={busy || !p.id} onClick={() => start(async () => {
            const r = await reportPerson(p.id!, why, `salir:${venue}`);
            setMsg(r.ok ? 'Denuncia enviada. La revisaremos. Si te sientes en peligro, llama al 112.' : r.error);
            setMode('done');
          })}>Enviar denuncia</button>
        </div>
      ) : (
        <div className="stack" style={{ gap: 8 }}>
          {p.st && <button type="button" className="btn acc" onClick={onStory}><Icon name="camera" />Ver sus estados</button>}
          <button type="button" className="btn sec" disabled={busy || !p.id} onClick={() => start(async () => {
            const r = await blockPerson(p.id!, p.name);
            setMsg(r.ok ? `Has bloqueado a ${p.name}. Ya no os veréis en Salir ni en los estados.` : r.error);
            setMode('done');
          })}><Icon name="ban" />Bloquear</button>
          <button type="button" className="btn ghost bad" onClick={() => setMode('report')}>Denunciar</button>
        </div>
      )}
    </Sheet>
  );
}
