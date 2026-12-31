// Tipos de AFTER DARK. El estado lo calcula la base de datos (ad_state): aquí solo se describe.

export type AdRarity = 'normal' | 'especial' | 'rara' | 'limitada';
export type AdStatus = 'invited' | 'declined' | 'ready' | 'revealed' | 'done' | 'cancelled';

export type AdCard = { id: string; name: string; subtitle: string; glyph: string; rarity: AdRarity; family: string; family_name: string; prompt: string | null };
export type AdPlayer = { id: string; name: string; handle: string; photo: string | null; accepted: boolean; ready: boolean; card: AdCard | null };
export type AdChallenge = { id: string; title: string; body: string; category: string; kind: 'solo' | 'match' | 'combo' };

export type AdState = {
  id: string;
  status: AdStatus;
  match: boolean | null;
  me: string;
  created_by: string | null;
  completed: boolean;
  changes: number;
  skips: number;
  created_at: string;
  deck: { id: string; name: string; tagline: string };
  players: AdPlayer[];
  challenge: AdChallenge | null;
};

export const RARITY_LABEL: Record<AdRarity, string> = { normal: 'Normal', especial: 'Especial', rara: 'Rara', limitada: 'Edición limitada' };

/** ¿Sigue la partida viva (hay que refrescar el estado)? */
export const isLive = (s: AdStatus) => s === 'invited' || s === 'ready' || s === 'revealed';
