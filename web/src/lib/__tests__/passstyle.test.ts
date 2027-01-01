import { describe, expect, it } from 'vitest';
import { asPassStyle, isLight } from '../passstyle';

describe('passstyle', () => {
  it('parte del tema de la tarjeta pública si no hay estilo propio', () => {
    const s = asPassStyle(undefined, 'oceano');
    expect(s.palette).toBe('oceano');
    expect(s.a).toBe('#22D3EE');
  });
  it('acepta colores propios y limpia lo inválido', () => {
    const s = asPassStyle({ palette: 'custom', a: '#ff0000', b: 'red', bg: '#000000', grad: 'x', text: 'Hola\u0007 mundo que tal estás esta noche de fiesta larga', rain: 'yes', sticker: '💣' });
    expect(s.a).toBe('#FF0000');
    expect(s.b).toBe('#8A2BD1');
    expect(s.grad).toBe('aurora');
    expect(s.text.length).toBeLessThanOrEqual(40);
    expect(s.text.includes('\u0007')).toBe(false);
    expect(s.rain).toBe(false);
    expect(s.sticker).toBe('');
  });
  it('detecta fondos claros', () => {
    expect(isLight('#F6F1EC')).toBe(true);
    expect(isLight('#0B0812')).toBe(false);
  });
});
