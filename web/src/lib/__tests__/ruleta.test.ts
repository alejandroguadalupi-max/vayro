import { describe, expect, it } from 'vitest';
import { pickPrompt, SEG_ANGLE, SEGMENTS, spinTo } from '@/lib/ruleta';

/** Qué segmento queda bajo la flecha (arriba) con la ruleta girada `angle` grados. */
const under = (angle: number) => Math.floor((((360 - (angle % 360)) % 360) + 360) % 360 / SEG_ANGLE);

describe('la ruleta', () => {
  it('cae siempre en el segmento elegido, desde cualquier posición', () => {
    for (const from of [0, 17, 359, 1234.5, -90]) {
      SEGMENTS.forEach((_, i) => {
        for (const jitter of [0, -15, 15]) {
          const a = spinTo(from, i, 5, jitter);
          expect(a).toBeGreaterThanOrEqual(from + 5 * 360);
          expect(under(a)).toBe(i);
        }
      });
    }
  });
  it('no repite retos hasta agotarlos', () => {
    const seg = SEGMENTS[0];
    const used = new Set<string>();
    for (let k = 0; k < seg.prompts.length; k++) used.add(pickPrompt(seg, used));
    expect(used.size).toBe(seg.prompts.length);
  });
  it('cada segmento tiene contenido', () => SEGMENTS.forEach((s) => expect(s.prompts.length).toBeGreaterThan(4)));
});
