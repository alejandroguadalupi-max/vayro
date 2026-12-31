'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { Icon } from '@/components/Icon';
import { shrinkImage } from '@/lib/image-client';
import { chatSnapshot, sendMessage, type ChatSnapshot } from './actions';

function left(expires: string | null, now: number) {
  if (!expires) return null;
  const ms = new Date(expires).getTime() - now;
  if (ms <= 0) return 'Cerrado';
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  return h ? `${h} h ${m} min` : `${m} min`;
}

export function Chat({ chatId, name, initial }: { chatId: string; name: string; initial: ChatSnapshot }) {
  const [s, setS] = useState(initial);
  const [now, setNow] = useState(() => Date.now());
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const closed = s.closed || (!!s.expires_at && new Date(s.expires_at).getTime() <= now);

  // Mensajes nuevos cada 3 s mientras está abierto y visible.
  useEffect(() => {
    if (closed) return;
    const t = window.setInterval(async () => {
      setNow(Date.now());
      if (document.visibilityState !== 'visible') return;
      const n = await chatSnapshot(chatId);
      if (n) setS(n);
    }, 3000);
    return () => window.clearInterval(t);
  }, [chatId, closed]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [s.messages.length]);

  const send = (photo?: File) =>
    start(async () => {
      setErr('');
      const fd = new FormData();
      fd.set('chat', chatId);
      fd.set('body', photo ? '' : text);
      if (photo) fd.set('photo', await shrinkImage(photo).catch(() => photo));
      const r = await sendMessage(fd);
      if (r.error) setErr(r.error);
      else {
        if (!photo) setText('');
        if (r.snapshot) setS(r.snapshot);
      }
    });

  const timer = left(s.expires_at, now);

  return (
    <div className="chat">
      <div className="chat-bar">
        <b>{name}</b>
        <span className={`chat-timer ${closed ? 'off' : ''}`}>
          <Icon name="clock" size={14} />
          {closed ? 'La noche terminó' : timer ? `Se cierra en ${timer}` : 'Se abre con el primer mensaje · dura entre 2 y 4 h'}
        </span>
      </div>
      <div className="chat-msgs" aria-live="polite">
        {s.messages.length === 0 && !closed && (
          <p className="chat-empty">Este chat dura solo una noche: entre 2 y 4 horas desde el primer mensaje. Después se borra todo, fotos incluidas.</p>
        )}
        {closed && s.messages.length === 0 && (
          <p className="chat-empty">El chat se cerró y se borró, como estaba previsto. Seguís conectados en vuestra agenda.</p>
        )}
        {s.messages.map((m) => (
          <div key={m.id} className={`msg ${m.mine ? 'me' : ''}`}>
            {m.photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.photo} alt="Foto" loading="lazy" />
            )}
            {m.body && <p>{m.body}</p>}
            <time>{new Date(m.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</time>
          </div>
        ))}
        <div ref={end} />
      </div>
      {err && <p className="formerr" role="alert" style={{ padding: '0 14px' }}>{err}</p>}
      {!closed && (
        <form
          className="chat-in"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) send();
          }}
        >
          <button type="button" className="icobtn" aria-label="Enviar una foto" onClick={() => file.current?.click()} disabled={pending}>
            <Icon name="plus" />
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
          <input className="in" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Escribe algo…" aria-label="Mensaje" />
          <button type="submit" className="btn acc" disabled={pending || !text.trim()} aria-label="Enviar"><Icon name="send" /></button>
        </form>
      )}
    </div>
  );
}
