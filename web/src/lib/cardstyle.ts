// Estilo de la tarjeta: cada persona elige el suyo para que ninguna tarjeta se parezca a otra.
// Sin dependencias de servidor: lo usan la tarjeta pública, la vista previa del editor y las fichas guardadas.

export const CARD_THEMES = [
  { id: 'neon', label: 'Neón', a: '#FF5C8A', b: '#8A2BD1', bg: '#0B0812' },
  { id: 'fuego', label: 'Fuego', a: '#FF8A1F', b: '#E0122F', bg: '#110705' },
  { id: 'oro', label: 'Oro', a: '#F2C66D', b: '#8A5A1C', bg: '#0E0B06' },
  { id: 'oceano', label: 'Océano', a: '#22D3EE', b: '#2F45FF', bg: '#050B16' },
  { id: 'jungla', label: 'Jungla', a: '#A3E635', b: '#0F766E', bg: '#050E0A' },
  { id: 'cereza', label: 'Cereza', a: '#FF8FAB', b: '#7F1D3A', bg: '#15060C' },
  { id: 'holo', label: 'Holo', a: '#C4B5FD', b: '#5EEAD4', bg: '#0C0C16' },
  { id: 'perla', label: 'Perla', a: '#E7B8A4', b: '#9AA5C1', bg: '#F6F1EC' },
] as const;

export const CARD_PATTERNS = [
  { id: 'nada', label: 'Liso' },
  { id: 'puntos', label: 'Puntos' },
  { id: 'rayas', label: 'Rayas' },
  { id: 'ondas', label: 'Ondas' },
  { id: 'estrellas', label: 'Estrellas' },
  { id: 'rejilla', label: 'Rejilla' },
  { id: 'grano', label: 'Grano' },
] as const;

export const CARD_FONTS = [
  { id: 'moderna', label: 'Moderna' },
  { id: 'elegante', label: 'Elegante' },
  { id: 'redonda', label: 'Redonda' },
  { id: 'maquina', label: 'Máquina' },
  { id: 'mano', label: 'A mano' },
] as const;

export const CARD_STICKERS = ['', '🍸', '🔥', '✨', '🌙', '🪩', '🎧', '💃', '🍒', '😈', '🌶️', '🦋', '🎲', '👑', '🫦', '💫'] as const;

export type CardTheme = (typeof CARD_THEMES)[number]['id'];
export type CardPattern = (typeof CARD_PATTERNS)[number]['id'];
export type CardFont = (typeof CARD_FONTS)[number]['id'];
export type CardStyle = { theme: CardTheme; pattern: CardPattern; font: CardFont; sticker: string };

export const DEFAULT_STYLE: CardStyle = { theme: 'neon', pattern: 'nada', font: 'moderna', sticker: '' };

const pick = <T extends string>(list: readonly { id: T }[], v: unknown, d: T): T => (list.some((x) => x.id === v) ? (v as T) : d);

/** Acepta cualquier cosa (datos antiguos, JSON manipulado) y devuelve un estilo válido. */
export function asStyle(v: unknown): CardStyle {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return {
    theme: pick(CARD_THEMES, o.theme, DEFAULT_STYLE.theme),
    pattern: pick(CARD_PATTERNS, o.pattern, DEFAULT_STYLE.pattern),
    font: pick(CARD_FONTS, o.font, DEFAULT_STYLE.font),
    sticker: (CARD_STICKERS as readonly string[]).includes(o.sticker as string) ? (o.sticker as string) : '',
  };
}

export const themeOf = (id: CardTheme) => CARD_THEMES.find((t) => t.id === id) ?? CARD_THEMES[0];
