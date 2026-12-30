import { describe, expect, it } from 'vitest';
import { DECK, duoDare, matchCards, nightCard, nightKey, pairSeed, ROULETTE, rouletteSpin } from '@/lib/night';

describe('carta de la noche', () => {
  it('la noche dura hasta las 6:00 de Madrid', () => {
    expect(nightKey(new Date('2026-12-31T01:00:00Z'))).toBe('2026-12-30'); // 2:00 en Madrid
    expect(nightKey(new Date('2026-12-31T06:00:00Z'))).toBe('2026-12-31'); // 7:00 en Madrid
  });

  it('cada persona tiene la misma carta toda la noche, y cambia otra noche', () => {
    const a = nightCard('alejandro', '2026-12-30');
    expect(nightCard('Alejandro ', '2026-12-30')).toEqual(a);
    const days = new Set(Array.from({ length: 20 }, (_, i) => nightCard('alejandro', `2027-01-${String(i + 1).padStart(2, '0')}`).id));
    expect(days.size).toBeGreaterThan(3);
  });

  it('las cartas se reparten por toda la baraja', () => {
    const ids = new Set(Array.from({ length: 300 }, (_, i) => nightCard(`p${i}`, '2026-12-30').id));
    expect(ids.size).toBe(DECK.length);
  });

  it('gemelas, mismo elemento o combinación; el reto es el mismo en los dos sentidos', () => {
    const [sol, rayo, luna] = [DECK[0], DECK[1], DECK[3]];
    expect(matchCards(sol, sol).kind).toBe('twin');
    expect(matchCards(sol, rayo).kind).toBe('kin');
    expect(matchCards(sol, luna).kind).toBe('mix');
    expect(matchCards(luna, sol).text).toBe(matchCards(sol, luna).text);
    expect(duoDare(sol, luna, 'k')).toBe(duoDare(luna, sol, 'k'));
  });
});

describe('ruleta para dos', () => {
  it('da igual quién guarde a quién: los dos ven el mismo resultado', () => {
    const owner = pairSeed('Alejandro Guadalupi', 'Lucía');
    const visitor = pairSeed('alejandro', 'lucia ');
    expect(owner).toBe(visitor);
    expect(rouletteSpin(owner, 0)).toBe(rouletteSpin(visitor, 0));
    expect(rouletteSpin(owner, 0)).toBeLessThan(ROULETTE.length);
  });
});
