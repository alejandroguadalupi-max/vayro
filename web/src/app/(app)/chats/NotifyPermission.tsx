'use client';

import { useState, useSyncExternalStore } from 'react';
import { Icon } from '@/components/Icon';

const read = () => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
const noop = () => () => {};

/** Pide permiso para que los mensajes salten como notificación del móvil cuando Vayro está en segundo plano. */
export function NotifyPermission() {
  const initial = useSyncExternalStore(noop, read, () => 'unsupported');
  const [state, setState] = useState<string | null>(null);
  const perm = state ?? initial;
  if (perm !== 'default') return null;
  return (
    <button
      type="button"
      className="notice notifyask"
      onClick={async () => {
        try {
          setState(await Notification.requestPermission());
        } catch {
          setState('denied');
        }
      }}
    >
      <Icon name="bell" /> <span><b>Activa las notificaciones</b> para enterarte de los mensajes aunque tengas Vayro en segundo plano.</span>
    </button>
  );
}
