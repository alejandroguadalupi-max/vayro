'use client';

import { startTransition, useActionState, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { deleteStatus, getStories, postStatus, type StatusState, type Story } from '@/app/(app)/estados/actions';
import { shrinkImage } from '@/lib/image-client';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

export type FeedItem = { profile_id: string; name: string; photo_url: string | null; handle: string; n: number; last_at: string; venue: string | null; mine: boolean };
export type Who = { id: string; name: string; photo: string | null };
type Opt = { id: string; name: string };

const noop = () => () => {};
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

const ago = (iso: string) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  return m < 60 ? `hace ${m} min` : `hace ${Math.round(m / 60)} h`;
};

/**
 * La fila de estados de fiesta (como las historias): primero el tuyo, luego la gente que puedes ver.
 * Los ve tu gente (Liga y conexiones) y quien va con su nombre a tu misma discoteca esa noche.
 */
export function StoryRow({ feed, me, venues, defaultVenue, title = 'Estados de esta noche' }: { feed: FeedItem[]; me: Who; venues: Opt[]; defaultVenue: string | null; title?: string }) {
  const [view, setView] = useState<Who | null>(null);
  const [add, setAdd] = useState(false);
  const mine = feed.find((f) => f.mine);
  const others = feed.filter((f) => !f.mine);
  return (
    <section className="st" aria-label={title}>
      <div className="st-h"><h2>{title}</h2>{others.length > 0 && <small>{others.length} {others.length === 1 ? 'persona' : 'personas'}</small>}</div>
      <div className="st-row">
        <div className="st-me">
          <button type="button" className={`st-i ${mine ? 'has' : ''}`} onClick={() => (mine ? setView(me) : setAdd(true))}>
            <span className="st-ring"><Avatar name={me.name} photoUrl={me.photo} size="md" /></span>
            <small>{mine ? 'Tu estado' : 'Subir'}</small>
          </button>
          <button type="button" className="st-plus" onClick={() => setAdd(true)} aria-label="Subir un estado"><Icon name="plus" size={14} /></button>
        </div>
        {others.map((f) => (
          <button type="button" key={f.profile_id} className="st-i has" onClick={() => setView({ id: f.profile_id, name: f.name, photo: f.photo_url })}>
            <span className="st-ring"><Avatar name={f.name} photoUrl={f.photo_url} size="md" /></span>
            <small>{f.name}</small>
          </button>
        ))}
        {others.length === 0 && <p className="st-empty">Cuando la gente suba fotos de su noche, saldrán aquí durante 24 horas.</p>}
      </div>
      {view && <StoryViewer who={view} mine={view.id === me.id} onClose={() => setView(null)} onAdd={() => { setView(null); setAdd(true); }} />}
      {add && <StatusComposer venues={venues} defaultVenue={defaultVenue} onClose={() => setAdd(false)} />}
    </section>
  );
}

/** Ver los estados de una persona a pantalla completa. Toca a los lados para pasar. */
export function StoryViewer({ who, mine = false, onClose, onAdd }: { who: Who; mine?: boolean; onClose: () => void; onAdd?: () => void }) {
  const mounted = useMounted();
  const router = useRouter();
  const [list, setList] = useState<Story[] | null>(null);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [gone, setGone] = useState(false);
  const t0 = useRef(0);

  useEffect(() => {
    let alive = true;
    getStories(who.id).then((s) => alive && setList(s), () => alive && setList([]));
    return () => {
      alive = false;
    };
  }, [who.id]);

  const next = useCallback(() => {
    if (list && i + 1 < list.length) setI(i + 1);
    else onClose();
  }, [list, i, onClose]);
  const prev = () => setI((k) => Math.max(0, k - 1));

  // Cada foto, 5 segundos (se para mientras mantienes el dedo).
  useEffect(() => {
    if (!list?.length || paused) return;
    const t = window.setTimeout(next, 5000);
    return () => window.clearTimeout(t);
  }, [i, list, paused, next]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [next, onClose]);

  if (!mounted) return null;
  const s = list?.[i];
  return createPortal(
    <div className="sv" role="dialog" aria-modal="true" aria-label={`Estados de ${who.name}`}>
      <div className="sv-bars">
        {(list ?? [null]).map((_, k) => <i key={k} className={k < i ? 'done' : k === i ? `on${paused ? ' paused' : ''}` : ''} style={k === i ? { animationPlayState: paused ? 'paused' : 'running' } : undefined} />)}
      </div>
      <div className="sv-top">
        <Avatar name={who.name} photoUrl={who.photo} />
        <span><b>{who.name}</b><small>{s ? [s.venue, ago(s.at)].filter(Boolean).join(' · ') : ''}</small></span>
        {mine && s && (
          <button
            type="button"
            className="icobtn"
            aria-label="Borrar este estado"
            disabled={gone}
            onClick={async () => {
              if (!confirm('¿Borrar este estado? También se quita de tu archivo.')) return;
              setGone(true);
              await deleteStatus(s.id);
              setGone(false);
              const rest = list!.filter((x) => x.id !== s.id);
              if (!rest.length) {
                onClose();
                router.refresh();
                return;
              }
              setList(rest);
              setI((k) => Math.min(k, rest.length - 1));
              router.refresh();
            }}
          >
            <Icon name="trash" />
          </button>
        )}
        <button type="button" className="icobtn" onClick={onClose} aria-label="Cerrar"><Icon name="close" /></button>
      </div>
      {list === null ? (
        <div className="sv-load" aria-label="Cargando" />
      ) : !s ? (
        <div className="sv-none">
          <p>{mine ? 'Aún no has subido nada hoy.' : `${who.name} no tiene estados que puedas ver.`}</p>
          {mine && onAdd && <button type="button" className="btn acc" onClick={onAdd}><Icon name="camera" />Subir un estado</button>}
        </div>
      ) : (
        <div
          className="sv-img"
          key={s.id}
          onPointerDown={() => {
            t0.current = Date.now();
            setPaused(true);
          }}
          onPointerUp={(e) => {
            setPaused(false);
            if (Date.now() - t0.current > 350) return; // mantener = pausa, no pasar
            const x = e.clientX / window.innerWidth;
            if (x < 0.33) prev();
            else next();
          }}
          onPointerCancel={() => setPaused(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.url} alt={s.caption || `Estado de ${who.name}`} draggable={false} />
          {s.caption && <p className="sv-cap">{s.caption}</p>}
        </div>
      )}
      {mine && s && onAdd && <button type="button" className="sv-add" onClick={onAdd}><Icon name="plus" size={16} />Otro</button>}
    </div>,
    document.body,
  );
}

/** Subir un estado: foto (cámara o galería), dónde estás y una frase si quieres. */
export function StatusComposer({ venues, defaultVenue, onClose }: { venues: Opt[]; defaultVenue: string | null; onClose: () => void }) {
  const router = useRouter();
  const [s, action, pending] = useActionState<StatusState, FormData>(postStatus, {});
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [venue, setVenue] = useState(defaultVenue ?? '');
  const [caption, setCaption] = useState('');
  const pick = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);
  useEffect(() => {
    if (s.ok) {
      router.refresh();
      onClose();
    }
  }, [s.ok, router, onClose]);

  const sorted = [...venues].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Sheet title="Tu estado de fiesta" onClose={onClose}>
      <input
        ref={pick}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          setFile(f);
          setPreview(URL.createObjectURL(f));
        }}
      />
      {!preview ? (
        <button type="button" className="sc-pick" onClick={() => pick.current?.click()}>
          <Icon name="camera" size={28} />
          <b>Haz o elige una foto</b>
          <small>Se ve 24 horas y se guarda para siempre en tu archivo</small>
        </button>
      ) : (
        <form
          className="sc"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!file) return;
            const fd = new FormData();
            fd.set('photo', await shrinkImage(file, 1440).catch(() => file));
            fd.set('venue', venue);
            fd.set('caption', caption);
            startTransition(() => action(fd));
          }}
        >
          <div className="sc-prev">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Tu foto" />
            <button type="button" className="sc-re" onClick={() => pick.current?.click()}>Cambiar</button>
          </div>
          <label className="sc-f">
            <span>¿Dónde estás?</span>
            <select value={venue} onChange={(e) => setVenue(e.target.value)}>
              <option value="">Sin discoteca</option>
              {sorted.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </label>
          <label className="sc-f">
            <span>Una frase (opcional)</span>
            <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={120} placeholder="Qué nochecita…" />
          </label>
          {s.error && <p className="formerr" role="alert">{s.error}</p>}
          <button type="submit" className="btn acc wide" disabled={pending}>{pending ? 'Subiendo…' : 'Publicar estado'}</button>
        </form>
      )}
    </Sheet>
  );
}
