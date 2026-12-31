import { describe, expect, it } from 'vitest';
import { asStyle, CARD_THEMES, DEFAULT_STYLE } from '@/lib/cardstyle';

describe('estilo de la tarjeta', () => {
  it('sin datos usa el estilo por defecto', () => {
    expect(asStyle(undefined)).toEqual(DEFAULT_STYLE);
    expect(asStyle(null)).toEqual(DEFAULT_STYLE);
    expect(asStyle('x')).toEqual(DEFAULT_STYLE);
  });
  it('respeta lo válido y descarta lo inventado', () => {
    expect(asStyle({ theme: 'oro', pattern: 'puntos', font: 'mano', sticker: '🔥' })).toEqual({ theme: 'oro', pattern: 'puntos', font: 'mano', sticker: '🔥' });
    expect(asStyle({ theme: 'hack', pattern: '<script>', font: 'comic', sticker: 'texto libre' })).toEqual(DEFAULT_STYLE);
  });
  it('cada tema tiene colores válidos', () => CARD_THEMES.forEach((t) => [t.a, t.b, t.bg].forEach((c) => expect(c).toMatch(/^#[0-9A-F]{6}$/i))));
});
