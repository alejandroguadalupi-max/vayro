'use client';

import { useEffect, useState } from 'react';
import { removePushSub, savePushSub } from '@/app/(app)/push-actions';
import { Icon } from './Icon';

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';
const HIDE = 'vy_push_hide';

export type PushState = 'loading' | 'unsupported' | 'install' | 'ask' | 'denied' | 'on';

const b64 = (s: string) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const supported = () => !!KEY && 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined';

async function subscription(create: boolean) {
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const have = await reg.pushManager.getSubscription();
  if (have || !create) return have;
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(KEY) });
}

/** Cómo están las notificaciones en este móvil. */
export async function pushState(): Promise<PushState> {
  if (isIos() && !standalone()) return 'install';
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'ask';
  const sub = await subscription(false).catch(() => null);
  return sub ? 'on' : 'ask';
}

/** Pide permiso y guarda este móvil. */
export async function enablePush(): Promise<PushState> {
  if (!supported()) return isIos() && !standalone() ? 'install' : 'unsupported';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'ask';
  const sub = await subscription(true);
  if (!sub) return 'ask';
  const r = await savePushSub(sub.toJSON() as Parameters<typeof savePushSub>[0]);
  if (r.ok) localStorage.setItem('vy_push', '1');
  return r.ok ? 'on' : 'ask';
}

export async function disablePush(): Promise<PushState> {
  const sub = await subscription(false).catch(() => null);
  if (sub) {
    await removePushSub(sub.endpoint);
    await sub.unsubscribe().catch(() => undefined);
  }
  localStorage.removeItem('vy_push');
  return 'ask';
}

/** Al abrir la web con el permiso ya dado, vuelve a guardar el móvil (por si la suscripción cambió). */
export async function refreshPush() {
  try {
    if (!supported() || Notification.permission !== 'granted') return;
    const sub = await subscription(true);
    if (sub && (await savePushSub(sub.toJSON() as Parameters<typeof savePushSub>[0])).ok) localStorage.setItem('vy_push', '1');
  } catch {}
}

export function usePushState() {
  const [st, setSt] = useState<PushState>('loading');
  useEffect(() => {
    let alive = true;
    pushState().then((s) => alive && setSt(s), () => alive && setSt('unsupported'));
    return () => {
      alive = false;
    };
  }, []);
  return [st, setSt] as const;
}

/** Tarjeta para activar los avisos (en Tu grupo). Se puede cerrar. */
export function PushCard({ text }: { text: string }) {
  const [st, setSt] = usePushState();
  const [hidden, setHidden] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHidden(localStorage.getItem(HIDE) === '1');
  }, []);
  if (hidden || (st !== 'ask' && st !== 'install')) return null;
  return (
    <div className="pushc">
      <span className="pushc-ic"><Icon name="bell" size={18} /></span>
      <span className="pushc-t">
        <b>{st === 'install' ? 'Añade Vayro a tu pantalla de inicio' : 'Activa las notificaciones'}</b>
        <small>{st === 'install' ? 'En iPhone, los avisos solo llegan con Vayro en la pantalla de inicio: toca Compartir y «Añadir a pantalla de inicio».' : text}</small>
      </span>
      {st === 'ask' && (
        <button type="button" className="btn acc sm" disabled={busy} onClick={async () => { setBusy(true); setSt(await enablePush().catch(() => 'ask' as const)); setBusy(false); }}>
          {busy ? '…' : 'Activar'}
        </button>
      )}
      <button type="button" className="pushc-x" aria-label="Cerrar" onClick={() => { localStorage.setItem(HIDE, '1'); setHidden(true); }}><Icon name="close" size={16} /></button>
    </div>
  );
}

/** Interruptor en Ajustes. */
export function PushToggle() {
  const [st, setSt] = usePushState();
  const [busy, setBusy] = useState(false);
  const msg: Record<PushState, string> = {
    loading: '…',
    unsupported: 'Este navegador no admite notificaciones.',
    install: 'En iPhone, añade Vayro a la pantalla de inicio (Compartir → «Añadir a pantalla de inicio») y actívalas desde ahí.',
    ask: 'Mensajes de tu grupo, la foto de grupo sorpresa y cuando os gustáis.',
    denied: 'Las bloqueaste. Actívalas en los ajustes del navegador para esta web.',
    on: 'Activadas en este móvil.',
  };
  return (
    <div className="pusht">
      <span><b>Notificaciones</b><small>{msg[st]}</small></span>
      {(st === 'ask' || st === 'on') && (
        <button
          type="button"
          className={`pusht-sw${st === 'on' ? ' on' : ''}`}
          role="switch"
          aria-checked={st === 'on'}
          aria-label="Notificaciones"
          disabled={busy}
          onClick={async () => { setBusy(true); setSt(await (st === 'on' ? disablePush() : enablePush()).catch(() => st)); setBusy(false); }}
        ><i /></button>
      )}
    </div>
  );
}
