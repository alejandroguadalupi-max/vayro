'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { MatchMark } from '@/components/LikeButton';
import { Sheet } from '@/components/Sheet';
import { StoryRow, StoryViewer, type FeedItem, type Who } from '@/components/Stories';
import { directions, LPA_CENTER, LPA_KM } from '@/lib/gc';
import { norm, type Venue } from '@/lib/geo';
import { addDays, nightChip, nightPhrase } from '@/lib/plans';
import { createClient } from '@/lib/supabase/client';
import { acceptConsent, blockPerson, clearPlan, reportPerson, savePlan, setPlanVisibility, type Vis } from './actions';

export type Spot = Venue & { zone: string; club: boolean; featured: boolean; promo: string; tickets_url: string; addr: string; what: string };
/** Un colega de tu liga y a cuánta gente ha conocido este mes. */
export type Crew = { id: string; name: string; photo: string | null; points: number };
/** Un sitio del buscador (OpenStreetMap). */
/** La fiesta de una noche (por día de la semana o fecha concreta). */
export type Party = { venue_id: string; weekday: number | null; night: string | null; title: string; blurb: string; music: string; starts: string; price: string };
type Place = { id: string; name: string; lat: number; lng: number; addr: string; what: string };
export type WeekRow = { night: string; venue_id: string; people: number };
export type MyPlan = { night: string; vis: Vis; venue: Venue };
export type Friend = { profile_id: string; name: string; photo_url: string | null; night: string; venue_id: string; venue: string };
/** Quien va y te deja ver su nombre. `st` = ha subido estados hoy. */
type Person = { id?: string; name: string; photo: string | null; handle: string; st?: boolean };
export type NightRow = { venue_id: string; name: string; lat: number; lng: number; km: number; people: number; mine: boolean; names: Person[] };
/** Alguien con quien es mutuo (os gustáis) y sale esa noche. */
export type Crush = { profile_id: string; name: string; photo_url: string | null; venue_id: string; venue: string; together: boolean };

const VIS: { id: Vis; t: string; d: string }[] = [
  { id: 'all', t: 'Con mi nombre', d: 'Te ven con nombre y foto quienes también van allí, tu Liga y la gente con la que tienes chat' },
  { id: 'friends', t: 'Solo mi Liga', d: 'Solo te ven tus colegas de la Liga; para los demás sales con un apodo' },
  { id: 'anon', t: 'Incógnito', d: 'Sales con un apodo. Si es mutuo con alguien y vais al mismo sitio, os veréis' },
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

/** Apodos para quien va en privado: no es su nombre, solo para poder contar caras. */
const NICK = ['Lince', 'Neón', 'Cometa', 'Búho', 'Eclipse', 'Pantera', 'Aurora', 'Zorro', 'Nébula', 'Halcón', 'Marea', 'Orión', 'Brisa', 'Volcán', 'Lobo', 'Selva', 'Cobalto', 'Rayo', 'Sirena', 'Tigre'];
function nicks(n: number, seed: string): string[] {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return Array.from({ length: n }, (_, i) => `${NICK[(h + i * 7) % NICK.length]}${i >= NICK.length ? ` ${Math.floor(i / NICK.length) + 1}` : ''}`);
}

/** La fiesta de esa noche: primero la de esa fecha, si no, la de ese día de la semana. */
function partyFor(parties: Party[], venue: string, night: string): Party | null {
  const wd = new Date(`${night}T12:00:00Z`).getUTCDay() || 7;
  return parties.find((p) => p.venue_id === venue && p.night === night) ?? parties.find((p) => p.venue_id === venue && !p.night && p.weekday === wd) ?? null;
}

/** Resalta lo que has escrito dentro del nombre. */
function Hl({ text, q }: { text: string; q: string }) {
  const i = norm(text).indexOf(norm(q));
  if (!q || i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}

export function Salir({
  today, start, focus, spots, week, mine, friends, hasLeague, leagueName, crew, parties, initialNight, feed, me, consented, ready,
}: {
  today: string; start: string; focus: string | null; spots: Spot[]; week: WeekRow[]; mine: MyPlan[]; friends: Friend[];
  hasLeague: boolean; leagueName: string | null; crew: Crew[]; parties: Party[]; initialNight: { night: string; rows: NightRow[]; crush: Crush[] }; feed: FeedItem[]; me: Who; consented: boolean; ready: boolean;
}) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)), [today]);
  const [sel, setSel] = useState(start);
  const [cache, setCache] = useState<Record<string, NightRow[]>>({ [initialNight.night]: initialNight.rows });
  const [crushes, setCrushes] = useState<Record<string, Crush[]>>({ [initialNight.night]: initialNight.crush });
  const [weekRows, setWeekRows] = useState(week);
  const [plans, setPlans] = useState<Record<string, { venue: Venue; vis: Vis }>>(() => Object.fromEntries(mine.map((p) => [p.night, { venue: p.venue, vis: p.vis }])));
  const [open, setOpen] = useState<string | null>(focus);
  const [q, setQ] = useState('');
  const [places, setPlaces] = useState<{ q: string; list: Place[] }>({ q: '', list: [] });
  const [extra, setExtra] = useState<Spot[]>([]);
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

  const allSpots = useMemo(() => [...spots, ...extra.filter((e) => !spots.some((s) => s.id === e.id))], [spots, extra]);

  // Buscador tipo Maps: según escribes, sitios de Las Palmas (OpenStreetMap), con una pausa corta.
  useEffect(() => {
    const s = q.trim();
    if (s.length < 2) return;
    const ctl = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const r = await fetch(`/api/lugares?q=${encodeURIComponent(s)}`, { signal: ctl.signal });
        const j = (await r.json()) as { places?: Place[] };
        setPlaces({ q: s, list: j.places ?? [] });
      } catch {
        if (!ctl.signal.aborted) setPlaces({ q: s, list: [] });
      }
    }, 280);
    return () => {
      ctl.abort();
      window.clearTimeout(t);
    };
  }, [q]);
  const byId = useMemo(() => new Map(allSpots.map((s) => [s.id, s])), [allSpots]);
  // Solo Las Palmas: lo que queda fuera no cuenta (ni en el número ni en el ranking).
  const rows = useMemo(() => cache[sel]?.filter((r) => byId.has(r.venue_id)), [cache, sel, byId]);
  const crush = crushes[sel] ?? [];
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
    const text = `${Phrase} salgo por ${v.name}. ¿Te vienes? Mira quién más va en Vayro:`;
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
  const friendsTonight = useMemo(() => friendsBy.get(sel) ?? [], [friendsBy, sel]);
  // Tus colegas: primero los que salen esa noche, luego por gente conocida este mes.
  const crewRows = useMemo(() => crew
    .map((c) => ({ c, f: friendsTonight.find((f) => f.profile_id === c.id) ?? null }))
    .sort((a, b) => Number(!!b.f) - Number(!!a.f) || b.c.points - a.c.points || a.c.name.localeCompare(b.c.name)), [crew, friendsTonight]);
  const nextOf = (id: string) => {
    const f = friends.find((x) => x.profile_id === id && x.night > sel);
    return f ? `${nightChip(f.night, today)} va a ${f.venue}` : null;
  };
  const openSpot = open ? byId.get(open) ?? null : null;

  // Buscador: salen las discotecas según escribes (primero las que empiezan así, luego las que más gente tienen).
  const hits = useMemo(() => {
    const n = norm(q);
    if (!n) return [];
    const starts = (s: Spot) => (norm(s.name).startsWith(n) || norm(s.name).includes(` ${n}`) ? 0 : 1);
    return allSpots
      .filter((s) => norm(s.name).includes(n) || norm(s.addr).includes(n))
      .sort((a, b) => starts(a) - starts(b) || (rowOf.get(b.id)?.people ?? 0) - (rowOf.get(a.id)?.people ?? 0) || a.name.localeCompare(b.name))
      .slice(0, 4);
  }, [q, allSpots, rowOf]);
  const more = useMemo(() => {
    const have = new Set(hits.map((h) => h.id));
    return places.q === q.trim() ? places.list.filter((p) => !have.has(p.id)).slice(0, 8 - Math.min(hits.length, 4)) : [];
  }, [places, q, hits]);
  const searching = q.trim().length >= 2 && places.q !== q.trim();
  const pick = (id: string) => {
    setQ('');
    setOpen(id);
  };
  const pickPlace = (p: Place) => {
    if (!byId.has(p.id)) {
      setExtra((x) => [...x, { id: p.id, name: p.name, lat: p.lat, lng: p.lng, zone: 'lpa', club: false, featured: false, promo: '', tickets_url: '', addr: p.addr, what: p.what }]);
    }
    pick(p.id);
  };
  const list = useMemo(() => allSpots.filter((s) => s.club || rowOf.has(s.id) || my?.venue.id === s.id).sort((a, b) =>
    (rowOf.get(b.id)?.people ?? 0) - (rowOf.get(a.id)?.people ?? 0) || Number(!!b.tickets_url) - Number(!!a.tickets_url) || Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name)),
  [allSpots, rowOf, my]);
  const top = list.slice(0, 5);

  return (
    <div className="wrap page salir so">
      <header className="so-h">
        <h1>Salir</h1>
        <span className="so-where"><Icon name="pin" size={13} /> Las Palmas</span>
      </header>

      <div className="so-search">
        <Icon name="search" size={17} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { if (hits[0]) pick(hits[0].id); else if (more[0]) pickPlace(more[0]); } if (e.key === 'Escape') setQ(''); }}
          placeholder={my ? 'Buscar un sitio' : `¿A dónde vas ${phrase}?`}
          aria-label="Buscar un sitio de Las Palmas"
          enterKeyHint="search"
          autoComplete="off"
        />
        {q && <button type="button" className="so-clear" aria-label="Borrar búsqueda" onClick={() => setQ('')}><Icon name="close" size={13} /></button>}
        {q && (
          <ul className="so-hits" role="listbox" aria-label="Sitios de Las Palmas">
            {hits.map((s) => {
              const n = rowOf.get(s.id)?.people ?? 0;
              return (
                <li key={s.id}>
                  <button type="button" role="option" aria-selected={false} onClick={() => pick(s.id)}>
                    <span className="so-hit-ic on"><Icon name="pin" size={16} /></span>
                    <span className="so-hit-t"><b><Hl text={s.name} q={q} /></b><small>{[s.what || (s.club ? 'Discoteca' : ''), s.addr || 'Las Palmas'].filter(Boolean).join(' · ')}</small></span>
                    {n > 0 ? <small className="so-hit-n">{n} {n === 1 ? 'va' : 'van'}</small> : s.tickets_url ? <small className="so-hit-tag">Entradas</small> : null}
                  </button>
                </li>
              );
            })}
            {more.map((p) => (
              <li key={p.id}>
                <button type="button" role="option" aria-selected={false} onClick={() => pickPlace(p)}>
                  <span className="so-hit-ic"><Icon name="pin" size={16} /></span>
                  <span className="so-hit-t"><b><Hl text={p.name} q={q} /></b><small>{[p.what, p.addr].filter(Boolean).join(' · ')}</small></span>
                </button>
              </li>
            ))}
            {searching && <li className="so-nohit">Buscando…</li>}
            {!searching && hits.length === 0 && more.length === 0 && <li className="so-nohit">No encontramos «{q}» en Las Palmas</li>}
          </ul>
        )}
      </div>

      <div className="so-days" role="tablist" aria-label="Noche">
        {days.map((d) => (
          <button key={d} type="button" role="tab" aria-selected={d === sel} className={d === sel ? 'on' : ''} onClick={() => { setSel(d); setErr(''); }}>
            {nightChip(d, today)}
            {plans[d] && <i aria-label="Tienes plan" />}
          </button>
        ))}
      </div>

      <StoryRow feed={feed} me={me} venues={allSpots.map((s) => ({ id: s.id, name: s.name }))} defaultVenue={plans[today]?.venue.id ?? null} title="Estados" />

      {my && (
        <div className="so-mine">
          <button type="button" className="so-mine-t" onClick={() => setOpen(my.venue.id)}>
            <small>Tu plan {phrase}</small>
            <b>{my.venue.name}</b>
          </button>
          {byId.get(my.venue.id)?.tickets_url && <a className="so-mine-tix" href={byId.get(my.venue.id)!.tickets_url} target="_blank" rel="noopener sponsored">Entradas</a>}
          <button type="button" className="so-ib" onClick={() => share(my.venue)} aria-label="Compartir mi plan"><Icon name="send" size={17} /></button>
          <button type="button" className="so-ib" aria-label="Quitar mi plan" onClick={drop} disabled={pending}><Icon name="close" size={17} /></button>
          <VisPick value={my.vis} onChange={changeVis} compact />
        </div>
      )}
      {err && <p className="plerr" role="alert">{err}</p>}
      {!ready && <p className="plerr soft">Falta un paso en la base de datos para activar los planes.</p>}

      {crush.length > 0 && (
        <ul className="so-crush">
          {crush.map((c) => (
            <li key={c.profile_id}>
              <button type="button" onClick={() => setOpen(c.venue_id)}>
                <span className="so-crush-av"><Avatar name={c.name} photoUrl={c.photo_url} /></span>
                <span className="so-crush-t">
                  <span><b>{c.name}</b> {c.together ? 'también va a' : 'va a'} <b>{c.venue}</b></span>
                  <small>Es mutuo · solo lo sabéis vosotros</small>
                </span>
                <MatchMark />
              </button>
            </li>
          ))}
        </ul>
      )}

      <section className="so-sec">
        <div className="so-sech">
          <h2>Lo más top {phrase}</h2>
          <small>{tonightTotal > 0 ? `${tonightTotal} ${tonightTotal === 1 ? 'persona sale' : 'personas salen'}` : 'Aún no sale nadie'}</small>
        </div>
        {rows === undefined ? (
          <div className="plskel" aria-hidden><span /><span /><span /></div>
        ) : (
          <ol className="so-top">
            {top.map((s, k) => {
              const r = rowOf.get(s.id);
              const n = r?.people ?? 0;
              const mineHere = my?.venue.id === s.id;
              const faces = r?.names.slice(0, 3) ?? [];
              const hidden = r ? Math.max(0, r.people - r.names.length - (r.mine ? 1 : 0)) : 0;
              const pt = partyFor(parties, s.id, sel);
              const about = pt ? [pt.title, pt.music].filter(Boolean).join(' · ') : s.promo || s.what || s.addr || 'Las Palmas';
              const line = mineHere ? (r && r.names.length ? `Vas tú, ${who(r.names, hidden)}` : 'Vas tú')
                : r && r.names.length ? `${who(r.names, hidden)} ${n === 1 ? 'va' : 'van'}`
                : n ? `${n} ${n === 1 ? 'persona va' : 'personas van'}` : 'Aún no va nadie';
              return (
                <li key={s.id} className={mineHere ? 'me' : ''}>
                  <button type="button" className="so-topb" onClick={() => setOpen(s.id)}>
                    <span className="so-rank">{k + 1}</span>
                    <span className="so-top-t">
                      <b>{s.name}</b>
                      <span className="so-about">{about}</span>
                      <small>
                        {faces.length > 0 && <span className="so-faces" aria-hidden>{faces.map((p, x) => <Avatar key={p.id ?? x} name={p.name} photoUrl={p.photo} />)}</span>}
                        {line}
                      </small>
                    </span>
                    <Icon name="chev" size={16} />
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        <p className="so-foot">¿Vas a otro sitio? Búscalo arriba.</p>
      </section>

      <section className="so-sec">
        <div className="so-sech">
          <h2>{leagueName ?? 'Tu liga'}</h2>
          <Link href="/liga" className="so-link">{hasLeague ? 'Ranking' : 'Crear'}</Link>
        </div>
        {!hasLeague ? (
          <Link href="/liga" className="so-league">
            <span className="so-hit-ic"><Icon name="people" size={17} /></span>
            <span><b>Tu gente de fiesta</b><small>Crea una liga con tus colegas: veréis a dónde sale cada uno y a cuánta gente conoce.</small></span>
            <Icon name="chev" size={16} />
          </Link>
        ) : crew.length === 0 ? (
          <Link href="/liga" className="so-league">
            <span className="so-hit-ic"><Icon name="send" size={17} /></span>
            <span><b>Invita a tus colegas</b><small>Pásales el código de tu liga.</small></span>
            <Icon name="chev" size={16} />
          </Link>
        ) : (
          <ul className="so-crew">
            {crewRows.map(({ c, f }) => (
              <li key={c.id}>
                <button type="button" onClick={() => f && setOpen(f.venue_id)} disabled={!f} className={f ? 'goes' : ''}>
                  <span className="so-crew-av"><Avatar name={c.name} photoUrl={c.photo} /></span>
                  <span className="so-crew-t">
                    <b>{c.name}</b>
                    <small>{f ? <>Va a <em>{f.venue}</em></> : nextOf(c.id) ?? `Sin plan ${phrase}`}</small>
                  </span>
                  <span className="so-crew-n" title="Personas que ha conocido este mes"><b>{c.points}</b><small>{c.points === 1 ? 'persona' : 'personas'}</small></span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {hasLeague && crew.length > 0 && <p className="so-foot">Los números son las personas con las que cada uno ha intercambiado la tarjeta este mes.</p>}
      </section>

      {openSpot && (
        <VenueSheet
          spot={openSpot}
          row={rowOf.get(openSpot.id) ?? null}
          party={partyFor(parties, openSpot.id, sel)}
          night={sel}
          stories={feed.filter((f) => !f.mine && f.venue === openSpot.name)}
          onStory={(w) => setStory(w)}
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

/** Ficha de un sitio: la fiesta de esa noche, estados desde allí, quién va y apuntarse. */
function VenueSheet({
  spot, row, party, night, stories, onStory, phrase, mine, otherPlan, vis, onVis, pending, friends, crush, onGo, onDrop, onShare, onPerson, err, onClose,
}: {
  spot: Spot; row: NightRow | null; party: Party | null; night: string; stories: FeedItem[]; onStory: (w: Who) => void; phrase: string; mine: boolean; otherPlan: string | null;
  vis: Vis; onVis: (v: Vis) => void; pending: boolean; friends: Friend[]; crush: Crush[]; onGo: () => void; onDrop: () => void; onShare: () => void;
  onPerson: (p: Person) => void; err: string; onClose: () => void;
}) {
  const [more, setMore] = useState(false);
  const n = row?.people ?? 0;
  const people = row?.names ?? [];
  const hidden = row ? Math.max(0, row.people - people.length - (row.mine ? 1 : 0)) : 0;
  const mates = new Set(friends.map((f) => f.profile_id));
  // Con nombre primero (tu liga delante), luego los que van en privado con apodo.
  const named = [...people].sort((a, b) => Number(mates.has(b.id ?? '')) - Number(mates.has(a.id ?? '')) || Number(!!b.st) - Number(!!a.st));
  const anon = nicks(hidden, `${spot.id}${night}`);
  const total = named.length + anon.length;
  const LIMIT = 8;
  const showNamed = more ? named : named.slice(0, LIMIT);
  const showAnon = more ? anon : anon.slice(0, Math.max(0, LIMIT - showNamed.length));
  const rest = total - showNamed.length - showAnon.length;
  const about = party?.blurb || spot.promo;
  const meta = [party?.music, party?.starts && `Desde las ${party.starts}`, party?.price].filter(Boolean) as string[];
  const Phrase = phrase[0].toUpperCase() + phrase.slice(1);
  return (
    <Sheet title={spot.name} onClose={onClose}>
      <div className="vs">
        <p className="vs-k">{[spot.what, spot.addr || 'Las Palmas'].filter(Boolean).join(' · ')}</p>

        {(party || about) && (
          <div className="vs-party">
            <small>{Phrase}</small>
            <b>{party?.title ?? spot.name}</b>
            {about && <p>{about}</p>}
            {meta.length > 0 && <div className="vs-meta">{meta.map((m) => <span key={m}>{m}</span>)}</div>}
          </div>
        )}

        <div className="vs-stats">
          <span><b>{n}</b> {n === 1 ? 'va' : 'van'} {phrase}</span>
          {friends.length > 0 && <span><b>{friends.length}</b> de tu liga</span>}
          {stories.length > 0 && <span><b>{stories.length}</b> con estados</span>}
        </div>

        {crush.map((c) => <p key={c.profile_id} className="vs-crush"><MatchMark /> <span><b>{c.name}</b> también va. Es mutuo.</span></p>)}

        {stories.length > 0 && (
          <div className="vs-block">
            <h3>Estados desde aquí</h3>
            <ul className="vs-st">
              {stories.map((f) => (
                <li key={f.profile_id}>
                  <button type="button" onClick={() => onStory({ id: f.profile_id, name: f.name, photo: f.photo_url })}>
                    <span className="vs-pav"><Avatar name={f.name} photoUrl={f.photo_url} size="md" /></span>
                    <small>{f.name}</small>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {total > 0 && (
          <div className="vs-block">
            <h3>Quién va</h3>
            <ul className="vs-who">
              {showNamed.map((p, k) => (
                <li key={p.id ?? p.handle ?? k}>
                  <button type="button" onClick={() => onPerson(p)}>
                    <span className={`vs-pav${p.st ? ' st' : ''}`}><Avatar name={p.name} photoUrl={p.photo} /></span>
                    <span className="vs-who-t"><b>{p.name}</b>{mates.has(p.id ?? '') ? <small>Tu liga</small> : p.st ? <small>Ha subido estados</small> : null}</span>
                  </button>
                </li>
              ))}
              {showAnon.map((nick, k) => (
                <li key={`a${k}`} className="anon">
                  <span className="vs-anon"><Icon name="user" size={16} /></span>
                  <span className="vs-who-t"><b>{nick}</b><small>En privado</small></span>
                </li>
              ))}
            </ul>
            {rest > 0 && <button type="button" className="so-more" onClick={() => setMore(true)}>Ver a los {total} que van</button>}
            {!mine && hidden > 0 && named.length === 0 ? (
              <p className="vs-hint"><Icon name="lock" size={12} /> Apúntate para ver los nombres de quienes van con su nombre. Los demás salen con un apodo.</p>
            ) : hidden > 0 ? (
              <p className="vs-hint">Quien va en privado sale con un apodo.</p>
            ) : null}
          </div>
        )}
        {n === 0 && <p className="small mute">Aún no va nadie de Vayro. Sé el primero.</p>}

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
            : <button type="button" className="btn acc vs-go" onClick={onGo} disabled={pending}>Me apunto</button>}
          {spot.tickets_url && <a className="btn vs-buy" href={spot.tickets_url} target="_blank" rel="noopener sponsored">Comprar entradas</a>}
        </div>
        <div className="vs-acts sec">
          <a className="btn sec" href={directions(spot)} target="_blank" rel="noopener noreferrer"><Icon name="pin" size={16} />Cómo llegar</a>
          <button type="button" className="btn sec" onClick={onShare}><Icon name="send" size={16} />Compartir</button>
        </div>
      </div>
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
        <li><span><Icon name="user" size={18} /></span><span>{vis === 'all' ? <><b>Te verán con tu nombre y tu foto</b> quienes también se apunten a ese sitio esa noche, tus amigos de la Liga y la gente con la que tienes chat.</> : <><b>Solo te verán tus amigos de la Liga</b>, con tu nombre y tu foto.</>}</span></li>
        <li><span><Icon name="people" size={18} /></span><span>Para el resto de la gente sales con un <b>apodo</b>, nunca con tu nombre.</span></li>
        <li><span><Icon name="heart" size={18} /></span><span>Si con alguien es mutuo (os gustáis), veréis a dónde va el otro.</span></li>
        <li><span><Icon name="lock" size={18} /></span><span>Puedes pasar a <b>incógnito</b> o borrar tu plan cuando quieras. Se borra solo a los 7 días.</span></li>
        <li><span><Icon name="ban" size={18} /></span><span>Si alguien te molesta, tócale en la lista para <b>bloquearle o denunciarle</b>.</span></li>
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
