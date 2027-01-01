'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from 'react';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { shrinkImage } from '@/lib/image-client';
import { PhotoTogether } from '@/components/PhotoTogether';
import { Sheet } from '@/components/Sheet';
import { LikeButton, MatchBurst, MatchMark } from '@/components/LikeButton';
import { createClient } from '@/lib/supabase/client';
import { chatPhotoUrls, chatSnapshot, sendMessage, type ChatMsg, type ChatSnapshot } from './actions';

type Pending = ChatMsg & { pending: true; failed?: boolean };

function left(expires: string | null, now: number) {
  if (!expires) return null;
  const ms = new Date(expires).getTime() - now;
  if (ms <= 0) return null;
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  return h ? `${h} h ${m} min` : `${Math.max(m, 1)} min`;
}

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const GAP = 20 * 60_000; // hora entre mensajes separados por más de 20 min
const GROUP = 2 * 60_000; // burbujas agrupadas si llegan seguidas
const DEFAULT_MS = 3 * 3600_000; // si no sabemos cuánto tocó en la ruleta
const SEND_ERR: Record<string, string> = { closed: 'Se acabó el tiempo: este chat ya está cerrado.', rate_limited: 'Vas muy rápido. Espera unos segundos.', not_connected: 'Ya no estáis conectados.' };

type Row = { id: string; sender_id: string; body: string; photo_path: string | null; created_at: string };
const SELECT = 'id,sender_id,body,photo_path,created_at';

/**
 * El chat habla directamente con la base de datos desde el móvil (sin pasar por el servidor de la web):
 * los mensajes llegan al instante por tiempo real y se envían en una sola petición.
 */
export function Chat({ chatId, me, name, photo, otherId, contactId, initial, like, plan = null }: { plan?: string | null; chatId: string; me: string; name: string; photo: string | null; otherId: string; contactId: string | null; initial: ChatSnapshot; like: { liked: boolean; mutual: boolean } }) {
  const [s, setS] = useState(initial);
  const [burst, setBurst] = useState(false);
  const [howto, setHowto] = useState(false);
  const [spun, setSpun] = useState<number | null>(null); // minutos que ha dado la ruleta ahora mismo
  const [noWheel, setNoWheel] = useState(false); // base de datos sin la ruleta: el primer mensaje abre el chat
  const [mine, setMine] = useState<Pending[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [zoom, setZoom] = useState<string | null>(null);
  const [snap, setSnap] = useState(false);
  const [, start] = useTransition();
  const sb = useRef<ReturnType<typeof createClient> | null>(null);
  const photoUrls = useRef(new Map<string, string>());
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastTyping = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const closed = s.closed || (!!s.expires_at && new Date(s.expires_at).getTime() <= now);
  const first = name.split(' ')[0];

  const db = () => (sb.current ??= createClient());

  /** Filas de la base de datos → mensajes (pide las URLs de las fotos nuevas, que son pocas). */
  const toMsgs = async (rows: Row[]): Promise<ChatMsg[]> => {
    const need = rows.map((r) => r.photo_path).filter((p): p is string => !!p && !photoUrls.current.has(p));
    if (need.length) {
      const got = await chatPhotoUrls(chatId, need).catch(() => ({}) as Record<string, string>);
      for (const [k, v] of Object.entries(got)) photoUrls.current.set(k, v);
    }
    return rows.map((r) => ({ id: r.id, mine: r.sender_id === me, body: r.body, photo: r.photo_path ? photoUrls.current.get(r.photo_path) ?? null : null, at: r.created_at }));
  };

  const merge = (incoming: ChatMsg[]) =>
    setS((cur) => {
      const byId = new Map(cur.messages.map((m) => [m.id, m]));
      for (const m of incoming) byId.set(m.id, { ...byId.get(m.id), ...m, photo: m.photo ?? byId.get(m.id)?.photo ?? null });
      return { ...cur, messages: [...byId.values()].sort((a, b) => a.at.localeCompare(b.at)) };
    });

  /** Estado completo, directo de la base de datos. Si algo falla, lo pide al servidor como antes. */
  const refresh = async () => {
    try {
      const c = db();
      const [msgs, chat, peer] = await Promise.all([
        c.from('chat_messages').select(SELECT).eq('chat_id', chatId).order('created_at').limit(500),
        c.from('chats').select('opened_at,expires_at').eq('id', chatId).maybeSingle(),
        c.rpc('chat_peer', { p_chat: chatId }),
      ]);
      if (msgs.error || chat.error || !chat.data) throw new Error('fallback');
      const p = (peer.data as { other_read_at: string | null; other_typing: boolean }[] | null)?.[0] ?? null;
      const messages = await toMsgs((msgs.data ?? []) as Row[]);
      const exp = chat.data.expires_at as string | null;
      const closed = !!exp && new Date(exp).getTime() <= Date.now();
      setS({ messages, opened_at: chat.data.opened_at as string | null, expires_at: exp, closed, kept: false, seen_at: p?.other_read_at ?? null, typing: !closed && !!p?.other_typing });
    } catch {
      const n = await chatSnapshot(chatId).catch(() => null);
      if (n) setS(n);
    }
  };
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  });

  // La primera vez que entras a un chat te explicamos que es temporal.
  useEffect(() => {
    try {
      if (!localStorage.getItem('vy-chat-howto2') && initial.opened_at) {
        localStorage.setItem('vy-chat-howto2', '1');
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setHowto(true);
      }
    } catch {}
  }, [initial.opened_at]);

  /** Girar la ruleta: la base de datos decide (2 a 5 h) y vale para los dos. */
  const spin = async (): Promise<number | null> => {
    const { data, error } = await db().rpc('chat_spin', { p_chat: chatId });
    if (error) {
      if (/PGRST202|chat_spin|function/i.test(error.code + error.message)) setNoWheel(true);
      else setErr(Object.entries(SEND_ERR).find(([k]) => error.message.includes(k))?.[1] ?? 'No se pudo girar. Inténtalo de nuevo.');
      return null;
    }
    return Number(data) || null;
  };

  /** Solo «Visto» y «escribiendo»: una consulta mínima. */
  const peek = async () => {
    const { data } = await db().rpc('chat_peer', { p_chat: chatId });
    const p = (data as { other_read_at: string | null; other_typing: boolean }[] | null)?.[0];
    if (p) setS((cur) => ({ ...cur, seen_at: p.other_read_at, typing: !cur.closed && p.other_typing }));
  };
  const markRead = () => {
    if (document.visibilityState === 'visible') db().rpc('chat_read', { p_chat: chatId }).then(() => {}, () => {});
  };

  // Tiempo real: cada mensaje nuevo entra al instante, sin esperar a ninguna consulta.
  useEffect(() => {
    if (closed) return;
    let alive = true;
    let off = () => {};
    (async () => {
      const c = db();
      const { data } = await c.auth.getSession();
      if (!alive || !data.session) return;
      c.realtime.setAuth(data.session.access_token);
      const ch = c
        .channel(`chat-${chatId}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `chat_id=eq.${chatId}` }, async (e) => {
          const row = e.new as Row;
          if (row.sender_id === me && !row.photo_path) {
            // Mi propio mensaje llega por aquí antes que la respuesta: quito su copia provisional.
            setMine((xs) => {
              const i = xs.findIndex((x) => !x.failed && !x.photo && x.body === row.body);
              return i < 0 ? xs : xs.filter((_, k) => k !== i);
            });
          }
          merge(await toMsgs([row]));
          if (row.sender_id !== me) {
            setS((cur) => ({ ...cur, typing: false }));
            markRead();
          }
        })
        .subscribe((st) => {
          // Al (re)conectar, nos ponemos al día por si se perdió algo.
          if (st === 'SUBSCRIBED') refreshRef.current();
        });
      off = () => {
        c.removeChannel(ch);
      };
    })().catch(() => {});
    return () => {
      alive = false;
      off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, closed]);

  // «Escribiendo» y «Visto» cada 2,5 s; la conversación entera cada 20 s por si falla el tiempo real.
  useEffect(() => {
    if (closed) return;
    markRead();
    let n = 0;
    const t = window.setInterval(() => {
      setNow(Date.now());
      if (document.visibilityState !== 'visible') return;
      if (++n % 8 === 0) refreshRef.current();
      else peek().catch(() => {});
    }, 2500);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        refreshRef.current();
        markRead();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closed]);

  const all: (ChatMsg | Pending)[] = [...s.messages, ...mine];
  const lastMine = [...s.messages].reverse().find((m) => m.mine);
  const seen = !!lastMine && !!s.seen_at && new Date(s.seen_at).getTime() >= new Date(lastMine.at).getTime();

  // Pegado abajo, como cualquier app de mensajes (salvo si estás leyendo más arriba).
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [all.length, s.typing]);

  const send = (photoFile?: File) => {
    const body = photoFile ? '' : text.trim();
    if (!body && !photoFile) return;
    const tmp: Pending = { id: `tmp-${Date.now()}`, mine: true, body, photo: photoFile ? URL.createObjectURL(photoFile) : null, at: new Date().toISOString(), pending: true };
    setMine((xs) => [...xs, tmp]);
    if (!photoFile) setText('');
    stick.current = true;
    setErr('');
    navigator.vibrate?.(8);
    const fail = (msg: string) => {
      setErr(msg);
      setMine((xs) => xs.map((x) => (x.id === tmp.id ? { ...x, failed: true } : x)));
      if (!photoFile) setText(body);
    };
    const firstMsg = !s.opened_at;
    if (!photoFile) {
      // Texto: una sola petición directa a la base de datos.
      db()
        .rpc('chat_send', { p_chat: chatId, p_body: body, p_photo: null })
        .then(({ data, error }) => {
          if (error) return fail(Object.entries(SEND_ERR).find(([k]) => error.message.includes(k))?.[1] ?? 'No se pudo enviar.');
          setMine((xs) => xs.filter((x) => x.id !== tmp.id));
          merge([{ id: data as string, mine: true, body, photo: null, at: tmp.at }]);
          if (firstMsg) refreshRef.current(); // el primer mensaje abre el chat y pone la hora de cierre
        }, () => fail('Sin conexión. Inténtalo de nuevo.'));
      return;
    }
    start(async () => {
      const fd = new FormData();
      fd.set('chat', chatId);
      fd.set('body', body);
      fd.set('photo', await shrinkImage(photoFile).catch(() => photoFile));
      const r = await sendMessage(fd).catch(() => ({ error: 'Sin conexión.', snapshot: null }));
      if (r.error) fail(r.error);
      else {
        if (r.snapshot) setS(r.snapshot);
        setMine((xs) => xs.filter((x) => x.id !== tmp.id));
        if (tmp.photo) URL.revokeObjectURL(tmp.photo);
      }
    });
  };

  const onType = (v: string) => {
    setText(v);
    const t = Date.now();
    if (v && t - lastTyping.current > 3000) {
      lastTyping.current = t;
      db().rpc('chat_typing', { p_chat: chatId }).then(() => {}, () => {});
    }
  };

  const timer = left(s.expires_at, now);
  const remaining = s.expires_at ? Math.max(0, new Date(s.expires_at).getTime() - now) : 0;
  const urgent = !!s.expires_at && remaining < 30 * 60_000;
  const total = s.expires_at && s.opened_at ? new Date(s.expires_at).getTime() - new Date(s.opened_at).getTime() : DEFAULT_MS;
  const pct = s.expires_at ? Math.min(1, remaining / Math.max(total, 1)) : 1;
  const needSpin = !s.opened_at && !closed && !noWheel;

  return (
    <div className="ig">
      <header className="ig-top">
        <Link className="icobtn" href="/chats" aria-label="Volver a los chats"><Icon name="back" /></Link>
        <Link className="ig-who" href={contactId ? `/contactos/${contactId}` : '/chats'}>
          <Avatar name={name} photoUrl={photo} />
          <span>
            <b>{name}{like.mutual && <> <MatchMark size={12} /></>}</b>
            <small className={s.typing ? 'typing' : ''}>
              {s.typing ? 'Escribiendo…' : closed ? 'Chat cerrado' : timer ? `Se borra en ${timer}` : 'Gira la ruleta para empezar'}
            </small>
            {plan && <small className="ig-plan"><Icon name="pin" size={11} />{plan}</small>}
          </span>
        </Link>
        {!closed && (
          <button type="button" className="icobtn ig-ad" onClick={() => setSnap(true)} aria-label={`Foto juntos con ${first}`} title="Foto juntos"><Icon name="camera" /></button>
        )}
        <LikeButton
          variant="icon"
          otherId={otherId}
          name={name}
          photo={photo}
          initial={{ liked: like.liked, mutual: like.mutual }}
          onChange={(r) => {
            if (r.mutual && !like.mutual) setBurst(true);
          }}
        />
      </header>
      {!closed && !needSpin && (
        <div className={`ig-expire ${urgent ? 'urgent' : ''}`} role="note">
          <span className="ig-ring" style={{ ['--p' as string]: pct }} aria-hidden><Icon name="clock" size={14} /></span>
          <span>
            {timer
              ? <>{spun ? <>¡La ruleta os da <b>{dur(spun)}</b>! </> : null}Os quedan <b>{timer}</b>. Después se borra todo.</>
              : <><b>Chat temporal:</b> dura lo que diga la ruleta (de 2 a 5 horas) y luego se borra.</>}
          </span>
          <button type="button" className="ig-how" onClick={() => setHowto(true)} aria-label="Cómo funciona">?</button>
        </div>
      )}

      <div
        className="ig-msgs"
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {needSpin ? (
          <Wheel
            name={first}
            photo={photo}
            onSpin={spin}
            onDone={(m) => {
              setSpun(m);
              refreshRef.current();
              input.current?.focus();
            }}
          />
        ) : (
          <div className="ig-intro">
            <Avatar name={name} photoUrl={photo} size="lg" />
            <b>{name}</b>
            <p>
              {closed
                ? 'Se acabó el tiempo: el chat se cerró y se borró, como estaba previsto. Seguís guardados en vuestra agenda.'
                : `Tenéis ${dur(Math.round(total / 60_000))} esta noche para conoceros. Si estáis cerca, sacaos una foto juntos: esa no se borra nunca.`}
            </p>
          </div>
        )}

        {all.map((m, i) => {
          const prev = all[i - 1];
          const next = all[i + 1];
          const t = new Date(m.at).getTime();
          const showTime = !prev || t - new Date(prev.at).getTime() > GAP;
          const joinPrev = !!prev && !showTime && prev.mine === m.mine && t - new Date(prev.at).getTime() < GROUP;
          const joinNext = !!next && next.mine === m.mine && new Date(next.at).getTime() - t < GROUP && new Date(next.at).getTime() - t <= GAP;
          const p = 'pending' in m ? m : null;
          return (
            <div key={m.id}>
              {showTime && <p className="ig-time">{hhmm(m.at)}</p>}
              <div className={`ig-row ${m.mine ? 'me' : ''} ${joinPrev ? 'jp' : ''} ${joinNext ? 'jn' : ''}`}>
                {!m.mine && <span className="ig-av">{!joinNext && <Avatar name={name} photoUrl={photo} />}</span>}
                <div className={`ig-b ${m.photo ? 'ph' : ''} ${p ? 'pend' : ''} ${p?.failed ? 'fail' : ''}`} title={hhmm(m.at)}>
                  {m.photo && (
                    <button type="button" className="ig-img" onClick={() => setZoom(m.photo)} aria-label="Ver foto">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.photo} alt="" loading="lazy" />
                    </button>
                  )}
                  {m.body && <p>{m.body}</p>}
                </div>
              </div>
              {p?.failed && <p className="ig-state fail">No se ha enviado</p>}
              {lastMine && m.id === lastMine.id && mine.length === 0 && <p className="ig-state">{seen ? 'Visto' : 'Enviado'}</p>}
            </div>
          );
        })}
        {s.typing && (
          <div className="ig-row">
            <span className="ig-av"><Avatar name={name} photoUrl={photo} /></span>
            <div className="ig-b ig-dots" aria-label={`${first} está escribiendo`}><i /><i /><i /></div>
          </div>
        )}
      </div>

      {err && <p className="ig-err" role="alert">{err}</p>}
      {needSpin ? (
        <div className="ig-closed spin"><Icon name="clock" size={16} /> Girad la ruleta para abrir el chat de esta noche.</div>
      ) : closed ? (
        <div className="ig-closed"><Icon name="clock" size={16} /> Se acabó el tiempo. Si os veis otra noche, podréis abrir otro chat.</div>
      ) : (
        <form
          className="ig-in"
          onSubmit={(e) => {
            e.preventDefault();
            send();
            input.current?.focus();
          }}
        >
          <button type="button" className="ig-cam" aria-label="Enviar una foto" onClick={() => file.current?.click()}>
            <Icon name="camera" />
          </button>
          <input
            ref={file}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) send(f);
            }}
          />
          <input ref={input} className="ig-text" value={text} onChange={(e) => onType(e.target.value)} maxLength={1000} placeholder="Mensaje…" aria-label="Mensaje" enterKeyHint="send" autoComplete="off" />
          {text.trim() ? (
            <button type="submit" className="ig-send">Enviar</button>
          ) : (
            <button type="button" className="icobtn" aria-label="Elegir una foto" onClick={() => file.current?.click()}><Icon name="image" /></button>
          )}
        </form>
      )}

      {snap && (
        <Sheet title={`Foto juntos con ${first}`} onClose={() => setSnap(false)}>
          <p className="mute" style={{ marginBottom: 14 }}>El chat se borra, la foto no: se guarda en la ficha de {first} y en vuestros recuerdos. {first} tiene que aceptarla.</p>
          <PhotoTogether partner={{ id: otherId, name, connected: true }} title="Foto juntos" />
        </Sheet>
      )}

      {howto && (
        <Sheet title="Así funciona el chat" onClose={() => setHowto(false)}>
          <ul className="howto">
            <li><span><Icon name="clock" size={18} /></span><span><b>La ruleta decide cuánto dura</b>: de 2 a 5 horas esa noche. Después se borra todo, mensajes y fotos.</span></li>
            <li><span><Icon name="heart" size={18} /></span><span><b>Dale me gusta si te gusta.</b> Es secreto: {first} solo se entera si es mutuo. No cambia el chat.</span></li>
            <li><span><Icon name="moon" size={18} /></span><span><b>Otra noche, otro chat</b>: si os volvéis a ver, giráis otra vez.</span></li>
            <li><span><Icon name="camera" size={18} /></span><span><b>La foto juntos no se borra nunca</b>: se guarda en su ficha y en Recuerdos.</span></li>
          </ul>
          <button type="button" className="btn acc wide" onClick={() => setHowto(false)}>Entendido</button>
        </Sheet>
      )}

      {burst && <MatchBurst name={name} photo={photo} onClose={() => setBurst(false)} />}

      {zoom && (
        <button type="button" className="ig-zoom" onClick={() => setZoom(null)} aria-label="Cerrar foto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" />
        </button>
      )}
    </div>
  );
}

/** "2 h", "3 h 30 min". */
function dur(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

const SLOTS = [120, 150, 180, 210, 240, 270, 300];
const SEG = 360 / SLOTS.length;

/** La ruleta del chat: la gira uno y le toca a los dos. */
function Wheel({ name, photo, onSpin, onDone }: { name: string; photo: string | null; onSpin: () => Promise<number | null>; onDone: (mins: number) => void }) {
  const [deg, setDeg] = useState(0);
  const [busy, setBusy] = useState(false);
  const [got, setGot] = useState<number | null>(null);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    navigator.vibrate?.([10, 40, 10]);
    // Empieza a girar ya, mientras llega el resultado.
    setDeg(360 * 2);
    const m = await onSpin();
    if (!m) {
      setBusy(false);
      setDeg(0);
      return;
    }
    const i = Math.max(0, SLOTS.indexOf(m));
    setDeg(360 * 6 + (360 - (i * SEG + SEG / 2)));
    window.setTimeout(() => {
      setGot(m);
      navigator.vibrate?.(30);
      window.setTimeout(() => onDone(m), 1400);
    }, 3300);
  };
  const bg = SLOTS.map((_, i) => `${i % 2 ? 'var(--wb)' : 'var(--wa)'} ${i * SEG}deg ${(i + 1) * SEG}deg`).join(',');
  return (
    <div className="wheel">
      <Avatar name={name} photoUrl={photo} size="lg" />
      <b className="wheel-h">{got ? `¡Tenéis ${dur(got)}!` : `Tú y ${name}: ¿cuánto os dura el chat?`}</b>
      <p className="wheel-s">{got ? 'A escribir. Cuando se acabe el tiempo, se borra todo.' : 'Gira la ruleta. Puede tocar de 2 a 5 horas esta noche, y vale para los dos.'}</p>
      <div className="wheel-box">
        <span className="wheel-pin" aria-hidden />
        <div className="wheel-d" style={{ transform: `rotate(${deg}deg)`, background: `conic-gradient(${bg})`, transition: busy ? 'transform 3.2s cubic-bezier(.17,.67,.2,1)' : 'none' }}>
          {SLOTS.map((m, i) => (
            <span key={m} style={{ transform: `rotate(${i * SEG + SEG / 2}deg)` }}><i>{dur(m).replace(' min', '').replace(' h ', 'h').replace(' h', 'h')}</i></span>
          ))}
        </div>
        <button type="button" className="wheel-go" onClick={go} disabled={busy}>{busy ? '…' : 'Girar'}</button>
      </div>
    </div>
  );
}
