'use client';

import { cleanNotice } from '@/lib/clean';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { acceptRequestQuick } from '@/app/(app)/actions';
import { pulse } from '@/app/(app)/live';
import { reportError } from '@/app/report';
import { liveStore, useLive, type Pulse } from '@/lib/live';
import { createClient } from '@/lib/supabase/client';
import { Avatar } from './Avatar';
import { refreshPush } from './Push';
import { Icon } from './Icon';

type Toast = {
  key: string;
  kind: 'msg' | 'request' | 'notice';
  title: string;
  body: string;
  href: string;
  name: string;
  avatar?: string | null;
  requestId?: string;
};

const POLL_MS = 5000;
const EMPTY: Pulse = { notifications: 0, latest: [], messages: [], invites: [], requests: [] };
const FRESH_MS = 3 * 60_000; // al abrir la web, solo salta lo de los últimos minutos

const ago = (iso: string) => Date.now() - new Date(iso).getTime();
const preview = (body: string, photo: boolean) => (photo && !body ? 'Te ha enviado una foto' : body.length > 90 ? body.slice(0, 88) + '…' : body);

/** Notificación del sistema (solo si la web está en segundo plano y el usuario dio permiso). */
function systemNotify(title: string, body: string, href: string) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || document.visibilityState === 'visible') return;
  // Con las notificaciones push activadas ya llegan por ahí: no repetirlas.
  if (localStorage.getItem('vy_push') === '1') return;
  try {
    const n = new Notification(title, { body, icon: '/icon-192.png', tag: href });
    n.onclick = () => {
      window.focus();
      window.location.href = href;
    };
  } catch {}
}

/**
 * Lo que mantiene la web «viva»: consulta lo nuevo cada pocos segundos (y al instante si llega un evento
 * en tiempo real), actualiza los contadores y hace saltar los mensajes, solicitudes e invitaciones.
 */
export function LiveProvider({ me, initialUnread }: { me: string; initialUnread: number }) {
  const router = useRouter();
  const path = usePathname();
  const pathRef = useRef(path);
  const seen = useRef<Set<string> | null>(null);
  const running = useRef(false);
  const sb = useRef<ReturnType<typeof createClient> | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    pathRef.current = path;
  }, [path]);

  // Si ya diste permiso para las notificaciones, este móvil queda guardado para recibirlas.
  useEffect(() => {
    refreshPush();
  }, []);

  const push = useCallback((t: Toast) => {
    setToasts((xs) => [t, ...xs.filter((x) => x.key !== t.key)].slice(0, 3));
    navigator.vibrate?.(t.kind === 'msg' ? 18 : [20, 50, 20]);
    systemNotify(t.title, t.body, t.href);
    window.setTimeout(() => setToasts((xs) => xs.filter((x) => x.key !== t.key)), t.kind === 'request' ? 12000 : 6000);
  }, []);

  const apply = useCallback(
    (p: Pulse) => {
      const first = seen.current === null;
      const known = (seen.current ??= new Set());
      const showable = (key: string, at: string) => {
        if (known.has(key)) return false;
        known.add(key);
        return !first || ago(at) < FRESH_MS;
      };
      const here = pathRef.current;
      let chatsChanged = false;

      for (const m of p.messages) {
        if (!showable('m' + m.id, m.at)) continue;
        chatsChanged = true;
        if (here === `/chats/${m.chat}`) continue;
        push({ key: 'm' + m.id, kind: 'msg', title: m.name, body: preview(m.body, m.photo), href: `/chats/${m.chat}`, name: m.name, avatar: m.avatar });
      }
      for (const r of p.requests) {
        if (!showable('r' + r.id, r.at)) continue;
        push({ key: 'r' + r.id, kind: 'request', title: `${r.name.split(' ')[0]} quiere intercambiar tarjetas`, body: 'Si aceptas, quedáis guardados y podréis chatear.', href: '/contactos', name: r.name, requestId: r.id });
      }
      const skip = new Set(['chat', 'play', 'request']); // ya salen arriba con su propio formato
      for (const n of p.latest) {
        if (skip.has(n.kind) || !showable('n' + n.id, n.created_at)) continue;
        // Mensajes del chat del grupo: como en Instagram, con el nombre del grupo (salvo si tienes ese chat abierto).
        if ((n.href ?? '').includes('&chat=1')) {
          if (document.documentElement.dataset.gchat && (n.href ?? '').includes(document.documentElement.dataset.gchat)) continue;
          push({ key: 'n' + n.id, kind: 'msg', title: cleanNotice(n.title), body: cleanNotice(n.body ?? ''), href: n.href, name: n.title });
          continue;
        }
        push({ key: 'n' + n.id, kind: 'notice', title: cleanNotice(n.title), body: cleanNotice(n.body ?? ''), href: n.href || '/avisos', name: n.title });
      }
      const prev = liveStore.get();
      liveStore.set({
        ready: true,
        notifications: p.notifications,
        unreadChats: p.messages.length,
        tick: prev.tick + 1,
        chatsTick: chatsChanged ? prev.chatsTick + 1 : prev.chatsTick,
      });
      // La lista de chats y el inicio se refrescan solos si llega algo nuevo.
      if (chatsChanged && (here === '/chats' || here === '/panel')) router.refresh();

      const total = p.notifications + p.messages.length;
      const base = document.title.replace(/^\(\d+\+?\) /, '');
      document.title = total ? `(${total > 9 ? '9+' : total}) ${base}` : base;
    },
    [push, router],
  );

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      // Directo a la base de datos desde el navegador: no ocupa la cola de acciones del servidor
      // (así guardar, enviar o aceptar nunca esperan detrás del pulso). Si falla, por el servidor.
      const db = (sb.current ??= createClient());
      // Si a tu grupo le toca la foto sorpresa, el aviso se crea (una vez) antes de leer lo nuevo.
      await db.rpc('group_moment_tick').then(() => undefined, () => undefined);
      const { data, error } = await db.rpc('vy_pulse');
      const p = !error && data ? { ...EMPTY, ...(data as Partial<Pulse>) } : await pulse();
      if (p) apply(p);
    } catch {
      // sin red: lo intentamos en el siguiente pulso
    } finally {
      running.current = false;
    }
  }, [apply]);

  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  }, [run]);

  // Contador inicial (pintado por el servidor) hasta el primer pulso.
  useEffect(() => {
    if (!liveStore.get().ready) liveStore.set({ notifications: initialUnread });
  }, [initialUnread]);

  // Pulso periódico mientras la web está a la vista, y uno inmediato al volver a ella.
  useEffect(() => {
    const tick = () => document.visibilityState === 'visible' && runRef.current();
    tick();
    const t = window.setInterval(tick, POLL_MS);
    const onVis = () => tick();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    window.addEventListener('online', onVis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
      window.removeEventListener('online', onVis);
    };
  }, []);

  // Fallos de la web: se guardan para poder arreglarlos (como mucho unos pocos por visita).
  useEffect(() => {
    let sent = 0;
    const send = (place: string, msg: string) => {
      if (sent++ >= 5 || /ResizeObserver|Script error|AbortError|NEXT_REDIRECT|NEXT_NOT_FOUND/.test(msg)) return;
      reportError(place, msg.slice(0, 1500), location.pathname, navigator.userAgent);
    };
    const onError = (e: ErrorEvent) => send('window.error', `${e.message} @ ${e.filename}:${e.lineno}:${e.colno}\n${e.error?.stack ?? ''}`);
    const onRejection = (e: PromiseRejectionEvent) => send('unhandledrejection', e.reason instanceof Error ? `${e.reason.message}\n${e.reason.stack ?? ''}` : String(e.reason));
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  // Tiempo real: un mensaje o aviso nuevo dispara el pulso al instante (si no está disponible, queda el sondeo).
  useEffect(() => {
    let off = () => {};
    let alive = true;
    let timer = 0;
    const kick = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => runRef.current(), 120);
    };
    (async () => {
      try {
        const sb = createClient();
        const { data } = await sb.auth.getSession();
        if (!alive || !data.session) return;
        sb.realtime.setAuth(data.session.access_token);
        const ch = sb
          .channel(`vy-live-${me}`)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, kick)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `profile_id=eq.${me}` }, kick)
          .subscribe();
        off = () => {
          sb.removeChannel(ch);
        };
      } catch {}
    })();
    return () => {
      alive = false;
      window.clearTimeout(timer);
      off();
    };
  }, [me]);

  return (
    <>
      <div className="ltoasts" aria-live="polite">
        {toasts.map((t) => (
          <ToastView key={t.key} t={t} onClose={() => setToasts((xs) => xs.filter((x) => x.key !== t.key))} onGo={() => router.push(t.href)} />
        ))}
      </div>
    </>
  );
}

function ToastView({ t, onClose, onGo }: { t: Toast; onClose: () => void; onGo: () => void }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  const router = useRouter();
  const startY = useRef<number | null>(null);
  return (
    <div
      className={`lt ${t.kind}`}
      role="status"
      onPointerDown={(e) => (startY.current = e.clientY)}
      onPointerUp={(e) => {
        if (startY.current !== null && startY.current - e.clientY > 24) onClose();
        startY.current = null;
      }}
    >
      <button
        type="button"
        className="lt-main"
        onClick={() => {
          onClose();
          onGo();
        }}
      >
        {t.kind === 'notice' ? <span className="lt-ic"><Icon name="bell" size={18} /></span> : <Avatar name={t.name} photoUrl={t.avatar ?? null} />}
        <span className="lt-t">
          <b>{done ?? t.title}</b>
          {!done && t.body && <span>{t.body}</span>}
        </span>
        <small>ahora</small>
      </button>
      {t.kind === 'request' && t.requestId && !done && (
        <div className="lt-acts">
          <button type="button" className="btn ghost sm" onClick={onClose}>Luego</button>
          <button
            type="button"
            className="btn acc sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await acceptRequestQuick(t.requestId!);
                if (r.ok) {
                  setDone(`Conectados con ${(r.name ?? t.name).split(' ')[0]}`);
                  navigator.vibrate?.([20, 40, 20]);
                  // A su ficha: ponerle nombre y darle ❤️ si te gusta.
                  if (r.contactId) router.push(`/contactos/${r.contactId}?nuevo=1`);
                  else router.refresh();
                  window.setTimeout(onClose, 2500);
                } else onGo();
              })
            }
          >
            {pending ? 'Aceptando…' : 'Aceptar'}
          </button>
        </div>
      )}
    </div>
  );
}

/** Contador de la campana / pestañas, en vivo. */
export function LiveBadge({ kind, initial = 0 }: { kind: 'notifications' | 'chats'; initial?: number }) {
  const s = useLive();
  const n = s.ready ? (kind === 'chats' ? s.unreadChats : s.notifications) : initial;
  if (!n) return null;
  return <b className="badge">{n > 9 ? '9+' : n}</b>;
}
