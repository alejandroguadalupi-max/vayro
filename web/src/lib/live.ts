// Estado «en vivo» compartido por toda la web: contadores, invitaciones y un pulso que avisa de cambios.
// Lo rellena <LiveProvider>; cualquier componente lo lee con useLive().

import { useSyncExternalStore } from 'react';

export type LiveNotice = { id: string; kind: string; title: string; body: string; href: string; created_at: string };
export type LiveMsg = { id: string; chat: string; body: string; photo: boolean; at: string; name: string; avatar: string | null };
export type LiveInvite = { id: string; name: string; avatar: string | null; at: string };
export type LiveRequest = { id: string; name: string; view: string | null; at: string };
export type Pulse = { notifications: number; latest: LiveNotice[]; messages: LiveMsg[]; invites: LiveInvite[]; requests: LiveRequest[] };

export type LiveState = { ready: boolean; notifications: number; unreadChats: number; tick: number; chatsTick: number };

let state: LiveState = { ready: false, notifications: 0, unreadChats: 0, tick: 0, chatsTick: 0 };
const subs = new Set<() => void>();

export const liveStore = {
  get: () => state,
  set(patch: Partial<LiveState>) {
    state = { ...state, ...patch };
    subs.forEach((f) => f());
  },
  subscribe(f: () => void) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
};

const server = () => state;
export function useLive(): LiveState {
  return useSyncExternalStore(liveStore.subscribe, liveStore.get, server);
}
