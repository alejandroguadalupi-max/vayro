import type { Metadata } from 'next';
import Link from 'next/link';
import { Submit } from '@/components/Submit';
import { requireAdmin } from '@/lib/admin';
import { createAdminClient } from '@/lib/supabase/admin';
import { addChallenge, deleteCard, deleteChallenge, saveCard, saveFamily, saveRarities, toggleChallenge } from './actions';

export const metadata: Metadata = { title: 'Administración', robots: { index: false } };

type Card = { id: string; deck_id: string; family_id: string; name: string; subtitle: string; glyph: string; rarity: string; active: boolean; sort: number };
type Ch = { id: string; kind: string; card_id: string | null; family_a: string | null; family_b: string | null; title: string; body: string; category: string; active: boolean };
type Game = { id: string; status: string; is_match: boolean | null; completed: boolean; skips: number; changes: number };

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : '—');

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ carta?: string; combos?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const db = createAdminClient();
  const [cards, fams, rars, chs, games, players, mems, chats, users] = await Promise.all([
    db.from('ad_cards').select('*').order('sort'),
    db.from('ad_families').select('*').order('sort'),
    db.from('ad_rarities').select('*'),
    db.from('ad_challenges').select('*').order('created_at'),
    db.from('ad_games').select('id,status,is_match,completed,skips,changes').limit(10000),
    db.from('ad_players').select('game_id,profile_id,card_id').limit(20000),
    db.from('memories').select('id', { count: 'exact', head: true }),
    db.from('chats').select('id', { count: 'exact', head: true }).not('opened_at', 'is', null),
    db.from('profiles').select('id', { count: 'exact', head: true }),
  ]);
  if (cards.error) return <div className="wrap page"><p className="notice warn">Falta ejecutar la migración de AFTER DARK.</p></div>;
  const C = (cards.data ?? []) as Card[];
  const F = (fams.data ?? []) as { id: string; name: string; tagline: string; sort: number; deck_id: string }[];
  const R = (rars.data ?? []) as { id: string; label: string; weight: number }[];
  const H = (chs.data ?? []) as Ch[];
  const G = (games.data ?? []) as Game[];
  const P = (players.data ?? []) as { game_id: string; profile_id: string; card_id: string | null }[];

  const played = G.filter((g) => g.status === 'revealed' || g.status === 'done');
  const accepted = G.filter((g) => !['invited', 'declined'].includes(g.status));
  const playedIds = new Set(played.map((g) => g.id));
  const perPlayer = new Map<string, number>();
  const perCard = new Map<string, { n: number; done: number }>();
  const doneIds = new Set(G.filter((g) => g.completed).map((g) => g.id));
  for (const p of P) {
    if (!playedIds.has(p.game_id)) continue;
    perPlayer.set(p.profile_id, (perPlayer.get(p.profile_id) ?? 0) + 1);
    if (p.card_id) {
      const x = perCard.get(p.card_id) ?? { n: 0, done: 0 };
      x.n++;
      if (doneIds.has(p.game_id)) x.done++;
      perCard.set(p.card_id, x);
    }
  }
  const players1 = perPlayer.size;
  const repeat = [...perPlayer.values()].filter((n) => n > 1).length;
  const totalW = R.reduce((a, r) => a + r.weight, 0);
  const selCard = sp.carta ? C.find((c) => c.id === sp.carta) : undefined;

  return (
    <div className="wrap page admin">
      <div className="ph"><div><h1>Administración</h1><p>AFTER DARK: contenido y uso. Los cambios se aplican al momento, sin tocar el código.</p></div></div>

      <section className="admstats">
        {[
          ['Usuarios', users.count ?? 0],
          ['Invitaciones', G.length],
          ['Aceptadas', `${accepted.length} · ${pct(accepted.length, G.length)}`],
          ['Partidas jugadas', played.length],
          ['Matches', `${played.filter((g) => g.is_match).length} · ${pct(played.filter((g) => g.is_match).length, played.length)}`],
          ['Retos completados', `${G.filter((g) => g.completed).length} · ${pct(G.filter((g) => g.completed).length, played.length)}`],
          ['Retos saltados', G.reduce((a, g) => a + g.skips, 0)],
          ['Retos cambiados', G.reduce((a, g) => a + g.changes, 0)],
          ['Recuerdos', mems.count ?? 0],
          ['Chats abiertos', chats.count ?? 0],
          ['Jugadores', players1],
          ['Vuelven a jugar', `${repeat} · ${pct(repeat, players1)}`],
        ].map(([k, v]) => (
          <div key={String(k)} className="card"><p className="small mute">{k}</p><div className="kpi">{v}</div></div>
        ))}
      </section>

      <div className="grid2" style={{ alignItems: 'start', marginTop: 20 }}>
        <div className="card">
          <h3>Rarezas</h3>
          <p className="small mute">Peso relativo de cada rareza al repartir. Probabilidad aproximada por carta según cuántas cartas haya de cada rareza.</p>
          <form action={saveRarities} className="stack" style={{ marginTop: 12 }}>
            {R.map((r) => (
              <label key={r.id} className="f"><span>{r.label} · {pct(r.weight * C.filter((c) => c.active && c.rarity === r.id).length, C.filter((c) => c.active).reduce((a, c) => a + (R.find((x) => x.id === c.rarity)?.weight ?? 0), 0))} del reparto</span>
                <input className="in" type="number" min={0} max={1000} name={r.id} defaultValue={r.weight} />
              </label>
            ))}
            <Submit className="btn sec" pendingText="Guardando…">Guardar pesos</Submit>
            <p className="small mute">Suma actual de pesos: {totalW}</p>
          </form>
        </div>
        <div className="card">
          <h3>Familias</h3>
          <div className="list" style={{ marginTop: 10 }}>
            {F.map((f) => <div key={f.id} className="li" style={{ cursor: 'default' }}><span className="t"><b>{f.name}</b><span>{f.id} · {f.tagline}</span></span></div>)}
          </div>
          <form action={saveFamily} className="stack" style={{ marginTop: 12 }}>
            <p className="sec-t" style={{ margin: 0 }}>Nueva familia (o editar por id)</p>
            <input className="in" name="id" placeholder="id (p. ej. summer)" required />
            <input className="in" name="name" placeholder="Nombre" required />
            <input className="in" name="tagline" placeholder="Lema" />
            <input className="in" name="deck" placeholder="Baraja (after-dark)" defaultValue="after-dark" />
            <Submit className="btn sec" pendingText="…">Guardar familia</Submit>
          </form>
        </div>
      </div>

      <p className="sec-t">Cartas · {C.length}</p>
      <div className="admcards">
        {C.map((c) => {
          const st = perCard.get(c.id);
          const n = H.filter((h) => h.card_id === c.id).length;
          return (
            <form key={c.id} action={saveCard} className={`card admcard ${c.active ? '' : 'off'}`}>
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="deck" value={c.deck_id} />
              <div className="row between"><b>{c.glyph} {c.name}</b><span className="small mute">{c.id}</span></div>
              <div className="admgrid">
                <input className="in" name="name" defaultValue={c.name} aria-label="Nombre" />
                <input className="in" name="subtitle" defaultValue={c.subtitle} aria-label="Subtítulo" />
                <input className="in" name="glyph" defaultValue={c.glyph} maxLength={4} aria-label="Símbolo" />
                <select className="in" name="family" defaultValue={c.family_id} aria-label="Familia">{F.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
                <select className="in" name="rarity" defaultValue={c.rarity} aria-label="Rareza">{R.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
                <input className="in" type="number" name="sort" defaultValue={c.sort} aria-label="Orden" />
              </div>
              <label className="row small"><input type="checkbox" name="active" defaultChecked={c.active} /> Activa</label>
              <p className="small mute">{st ? `${st.n} veces repartida · ${pct(st.done, st.n)} completadas` : 'Aún sin jugar'} · {n} retos</p>
              <div className="row">
                <Submit className="btn sm sec" pendingText="…">Guardar</Submit>
                <Link className="btn sm ghost" href={`/admin?carta=${c.id}#retos`}>Retos</Link>
                <button formAction={deleteCard} className="btn sm ghost" style={{ color: 'var(--bad)' }}>Borrar</button>
              </div>
            </form>
          );
        })}
        <form action={saveCard} className="card admcard">
          <b>Nueva carta</b>
          <div className="admgrid">
            <input className="in" name="id" placeholder="id (p. ej. the-moon)" required />
            <input className="in" name="name" placeholder="Nombre" required />
            <input className="in" name="subtitle" placeholder="Subtítulo" />
            <input className="in" name="glyph" placeholder="Símbolo" maxLength={4} />
            <select className="in" name="family">{F.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
            <select className="in" name="rarity" defaultValue="normal">{R.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
          </div>
          <input type="hidden" name="deck" value="after-dark" />
          <label className="row small"><input type="checkbox" name="active" defaultChecked /> Activa</label>
          <Submit className="btn sm acc" pendingText="…">Crear carta</Submit>
        </form>
      </div>

      <section id="retos" style={{ marginTop: 24 }}>
        <div className="row between">
          <p className="sec-t" style={{ margin: 0 }}>{selCard ? `Retos de ${selCard.name}` : sp.combos ? 'Retos combinados' : 'Retos'}</p>
          <span className="row"><Link className="btn sm ghost" href="/admin?combos=1#retos">Combinados</Link></span>
        </div>
        {!selCard && !sp.combos && <p className="small mute">Elige una carta («Retos») o mira los combinados.</p>}
        {(selCard || sp.combos) && (
          <>
            <div className="list" style={{ marginTop: 10 }}>
              {H.filter((h) => (selCard ? h.card_id === selCard.id : h.kind === 'combo')).map((h) => (
                <div key={h.id} className="li" style={{ cursor: 'default', alignItems: 'flex-start', opacity: h.active ? 1 : 0.5 }}>
                  <span className="t">
                    <b>{h.title} <span className="tag">{h.kind}{h.kind === 'combo' ? ` · ${h.family_a}×${h.family_b}` : ''}</span></b>
                    <span style={{ whiteSpace: 'normal' }}>{h.body}</span>
                  </span>
                  <form action={toggleChallenge}><input type="hidden" name="id" value={h.id} /><input type="hidden" name="active" value={h.active ? '0' : '1'} /><Submit className="btn sm ghost" pendingText="…">{h.active ? 'Desactivar' : 'Activar'}</Submit></form>
                  <form action={deleteChallenge}><input type="hidden" name="id" value={h.id} /><Submit className="btn sm ghost" pendingText="…">Borrar</Submit></form>
                </div>
              ))}
            </div>
            <form action={addChallenge} className="card stack" style={{ marginTop: 12 }}>
              <b>Nuevo reto</b>
              {selCard ? (
                <>
                  <input type="hidden" name="card" value={selCard.id} />
                  <select className="in" name="kind" defaultValue="match"><option value="match">Match (si coincidís en esta carta)</option><option value="solo">Pregunta propia de la carta</option></select>
                </>
              ) : (
                <>
                  <input type="hidden" name="kind" value="combo" />
                  <div className="duo">
                    <select className="in" name="family_a">{F.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
                    <select className="in" name="family_b">{F.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
                  </div>
                </>
              )}
              <input className="in" name="title" placeholder="Título" required maxLength={80} />
              <textarea className="in" name="body" placeholder="Instrucciones (siempre voluntario y seguro)" required maxLength={400} />
              <input className="in" name="category" placeholder="Categoría" maxLength={30} />
              <Submit className="btn sm acc" pendingText="…">Añadir reto</Submit>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
