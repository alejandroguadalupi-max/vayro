'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from 'react';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { shrinkImage } from '@/lib/image-client';
import { useLive } from '@/lib/live';
import { chatSnapshot, chatTyping, sendMessage, type ChatMsg, type ChatSnapshot } from './actions';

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

export function Chat({ chatId, name, photo, otherId, contactId, initial }: { chatId: string; name: string; photo: string | null; otherId: string; contactId: string | null; initial: ChatSnapshot }) {
  const [s, setS] = useState(initial);
  const [mine, setMine] = useState<Pending[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [zoom, setZoom] = useState<string | null>(null);
  const [, start] = useTransition();
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastTyping = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const { chatsTick } = useLive();
  const closed = s.closed || (!!s.expires_at && new Date(s.expires_at).getTime() <= now);
  const first = name.split(' ')[0];

  const refresh = async () => {
    const n = await chatSnapshot(chatId);
    if (n) setS(n);
  };
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  });

  // Mensajes nuevos: cada 2,5 s con la conversación a la vista, y al instante si llega un aviso en tiempo real.
  useEffect(() => {
    if (closed) return;
    const t = window.setInterval(() => {
      setNow(Date.now());
      if (document.visibilityState === 'visible') refreshRef.current();
    }, 2500);
    return () => window.clearInterval(t);
  }, [closed]);
  useEffect(() => {
    if (chatsTick) refreshRef.current();
  }, [chatsTick]);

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
    start(async () => {
      const fd = new FormData();
      fd.set('chat', chatId);
      fd.set('body', body);
      if (photoFile) fd.set('photo', await shrinkImage(photoFile).catch(() => photoFile));
      const r = await sendMessage(fd);
      if (r.error) {
        setErr(r.error);
        setMine((xs) => xs.map((x) => (x.id === tmp.id ? { ...x, failed: true } : x)));
        if (!photoFile) setText(body);
      } else {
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
      chatTyping(chatId).catch(() => {});
    }
  };

  const timer = left(s.expires_at, now);
  const urgent = !!s.expires_at && new Date(s.expires_at).getTime() - now < 30 * 60_000;

  return (
    <div className="ig">
      <header className="ig-top">
        <Link className="icobtn" href="/chats" aria-label="Volver a los chats"><Icon name="back" /></Link>
        <Link className="ig-who" href={contactId ? `/contactos/${contactId}` : '/chats'}>
          <Avatar name={name} photoUrl={photo} />
          <span>
            <b>{name}</b>
            <small className={s.typing ? 'typing' : ''}>
              {s.typing ? 'Escribiendo…' : closed ? 'Chat cerrado' : timer ? `Se borra en ${timer}` : 'Chat de la noche'}
            </small>
          </span>
        </Link>
        {!closed && (
          <Link className="icobtn ig-ad" href={`/ruleta?con=${otherId}`} aria-label={`Jugar a La Ruleta con ${first}`} title="La Ruleta"><Icon name="cards" /></Link>
        )}
      </header>
      {!closed && (
        <div className={`ig-expire ${urgent ? 'urgent' : ''}`} role="note">
          <Icon name="clock" size={15} />
          <span>
            {timer
              ? <>Este chat se cierra en <b>{timer}</b> y se borra todo.{urgent ? ' Si queréis seguir hablando, pasaos el Instagram o el número.' : ''}</>
              : <>Este chat se cierra <b>unas horas después del primer mensaje</b> y se borra todo.</>}
          </span>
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
        <div className="ig-intro">
          <Avatar name={name} photoUrl={photo} size="lg" />
          <b>{name}</b>
          <p>
            {closed
              ? 'La noche terminó: el chat se cerró y se borró, como estaba previsto. Seguís conectados en vuestra agenda.'
              : 'Chat de una sola noche. Dura entre 2 y 4 horas desde el primer mensaje y después se borra todo, fotos incluidas.'}
          </p>
        </div>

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
      {closed ? (
        <div className="ig-closed"><Icon name="clock" size={16} /> La noche terminó. Podréis abrir otro chat otro día.</div>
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

      {zoom && (
        <button type="button" className="ig-zoom" onClick={() => setZoom(null)} aria-label="Cerrar foto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" />
        </button>
      )}
    </div>
  );
}
