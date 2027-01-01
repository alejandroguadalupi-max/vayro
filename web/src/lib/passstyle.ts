// Estilo de "Mi tarjeta" (la del QR). Es independiente del estilo de la tarjeta pública:
// cada uno puede tener un pase totalmente distinto. Sin dependencias de servidor.

export const PASS_PALETTES = [
  { id: 'neon', label: 'Neón', a: '#FF5C8A', b: '#8A2BD1', bg: '#0B0812' },
  { id: 'fuego', label: 'Fuego', a: '#FF8A1F', b: '#E0122F', bg: '#110705' },
  { id: 'oro', label: 'Oro', a: '#F2C66D', b: '#8A5A1C', bg: '#0E0B06' },
  { id: 'oceano', label: 'Océano', a: '#22D3EE', b: '#2F45FF', bg: '#050B16' },
  { id: 'jungla', label: 'Jungla', a: '#A3E635', b: '#0F766E', bg: '#050E0A' },
  { id: 'cereza', label: 'Cereza', a: '#FF8FAB', b: '#7F1D3A', bg: '#15060C' },
  { id: 'miami', label: 'Miami', a: '#FF71CE', b: '#01CDFE', bg: '#120A2A' },
  { id: 'atardecer', label: 'Atardecer', a: '#FFB347', b: '#C2185B', bg: '#1A0A14' },
  { id: 'lima', label: 'Lima', a: '#D9F99D', b: '#22C55E', bg: '#07120A' },
  { id: 'lavanda', label: 'Lavanda', a: '#C4B5FD', b: '#F0ABFC', bg: '#120E1F' },
  { id: 'hielo', label: 'Hielo', a: '#E0F2FE', b: '#7DD3FC', bg: '#0A1620' },
  { id: 'noche', label: 'Noche', a: '#9CA3AF', b: '#1F2937', bg: '#050506' },
  { id: 'perla', label: 'Perla', a: '#E7B8A4', b: '#9AA5C1', bg: '#F6F1EC' },
  { id: 'papel', label: 'Papel', a: '#F59E0B', b: '#EF4444', bg: '#FFF8EE' },
  { id: 'menta', label: 'Menta', a: '#5EEAD4', b: '#A7F3D0', bg: '#F0FDF9' },
] as const;

export const PASS_GRADS = [
  { id: 'aurora', label: 'Aurora' },
  { id: 'lineal', label: 'Degradado' },
  { id: 'radial', label: 'Foco' },
  { id: 'malla', label: 'Malla' },
  { id: 'solido', label: 'Liso' },
] as const;

export const PASS_PATTERNS = [
  { id: 'nada', label: 'Nada' },
  { id: 'puntos', label: 'Puntos' },
  { id: 'rayas', label: 'Rayas' },
  { id: 'ondas', label: 'Ondas' },
  { id: 'cuadros', label: 'Cuadros' },
  { id: 'rejilla', label: 'Rejilla' },
  { id: 'estrellas', label: 'Estrellas' },
  { id: 'corazones', label: 'Corazones' },
  { id: 'confeti', label: 'Confeti' },
  { id: 'grano', label: 'Grano' },
] as const;

export const PASS_FINISHES = [
  { id: 'brillo', label: 'Brillo' },
  { id: 'holo', label: 'Holográfico' },
  { id: 'metal', label: 'Metal' },
  { id: 'cristal', label: 'Cristal' },
  { id: 'mate', label: 'Mate' },
] as const;

export const PASS_FONTS = [
  { id: 'moderna', label: 'Moderna' },
  { id: 'elegante', label: 'Elegante' },
  { id: 'redonda', label: 'Redonda' },
  { id: 'maquina', label: 'Máquina' },
  { id: 'mano', label: 'A mano' },
  { id: 'gigante', label: 'Gigante' },
] as const;

export const PASS_BORDERS = [
  { id: 'nada', label: 'Sin borde' },
  { id: 'fino', label: 'Fino' },
  { id: 'neon', label: 'Neón' },
  { id: 'doble', label: 'Doble' },
] as const;

export const PASS_LAYOUTS = [
  { id: 'clasica', label: 'Clásica' },
  { id: 'centrada', label: 'Centrada' },
  { id: 'lateral', label: 'Lateral' },
] as const;

export const PASS_QRS = [
  { id: 'blanco', label: 'Blanco' },
  { id: 'color', label: 'A color' },
  { id: 'tinte', label: 'Tintado' },
] as const;

export const PASS_STICKERS = ['', '🍸', '🔥', '✨', '🌙', '🪩', '🎧', '💃', '🍒', '😈', '🌶️', '🦋', '🎲', '👑', '🫦', '💫', '🍾', '🌴', '⚡', '🖤', '💜', '🌈', '🐍', '🦄'] as const;

type Id<T extends readonly { id: string }[]> = T[number]['id'];
export type PassStyle = {
  palette: Id<typeof PASS_PALETTES> | 'custom';
  a: string;
  b: string;
  bg: string;
  grad: Id<typeof PASS_GRADS>;
  pattern: Id<typeof PASS_PATTERNS>;
  finish: Id<typeof PASS_FINISHES>;
  font: Id<typeof PASS_FONTS>;
  border: Id<typeof PASS_BORDERS>;
  layout: Id<typeof PASS_LAYOUTS>;
  qr: Id<typeof PASS_QRS>;
  sticker: string;
  rain: boolean;
  text: string;
};

export const DEFAULT_PASS: PassStyle = {
  palette: 'neon', a: '#FF5C8A', b: '#8A2BD1', bg: '#0B0812',
  grad: 'aurora', pattern: 'nada', finish: 'brillo', font: 'moderna', border: 'nada', layout: 'clasica', qr: 'blanco',
  sticker: '', rain: false, text: '',
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const pick = <T extends string>(list: readonly { id: T }[], v: unknown, d: T): T => (list.some((x) => x.id === v) ? (v as T) : d);
const hex = (v: unknown, d: string) => (typeof v === 'string' && HEX.test(v) ? v.toUpperCase() : d);

/** Acepta cualquier cosa y devuelve un estilo válido. Si no hay estilo propio, parte del de la tarjeta pública. */
export function asPassStyle(v: unknown, fallbackTheme?: string): PassStyle {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const pal = o.palette === 'custom' ? 'custom' : pick(PASS_PALETTES, o.palette ?? fallbackTheme, DEFAULT_PASS.palette as Id<typeof PASS_PALETTES>);
  const base = PASS_PALETTES.find((p) => p.id === pal) ?? PASS_PALETTES[0];
  return {
    palette: pal,
    a: pal === 'custom' ? hex(o.a, base.a) : base.a,
    b: pal === 'custom' ? hex(o.b, base.b) : base.b,
    bg: pal === 'custom' ? hex(o.bg, base.bg) : base.bg,
    grad: pick(PASS_GRADS, o.grad, DEFAULT_PASS.grad),
    pattern: pick(PASS_PATTERNS, o.pattern, DEFAULT_PASS.pattern),
    finish: pick(PASS_FINISHES, o.finish, DEFAULT_PASS.finish),
    font: pick(PASS_FONTS, o.font, DEFAULT_PASS.font),
    border: pick(PASS_BORDERS, o.border, DEFAULT_PASS.border),
    layout: pick(PASS_LAYOUTS, o.layout, DEFAULT_PASS.layout),
    qr: pick(PASS_QRS, o.qr, DEFAULT_PASS.qr),
    sticker: (PASS_STICKERS as readonly string[]).includes(o.sticker as string) ? (o.sticker as string) : '',
    rain: o.rain === true,
    text: typeof o.text === 'string' ? o.text.replace(/\p{Cc}/gu, '').trim().slice(0, 40) : '',
  };
}

/** ¿El fondo es claro? Entonces el texto va oscuro. */
export function isLight(bg: string): boolean {
  const n = parseInt(bg.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}
