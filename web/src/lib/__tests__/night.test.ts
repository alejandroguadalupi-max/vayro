import { describe, expect, it } from 'vitest';
import { cardById, characterFor, DECK, duoDare, matchCards, pairSeed, ROULETTE, rouletteSpin } from '@/lib/night';

describe('personajes Vayro', () => {
  it('cada cuenta tiene siempre el mismo personaje', () => {
    const id = '3f6c1f7e-1111-4222-8333-944455556666';
    expect(characterFor(id)).toEqual(characterFor(id));
  });

  it('salen todos los personajes, y los legendarios son los más raros', () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < 6000; i++) {
      const c = characterFor(`user-${i}`);
      counts.set(c.id, (counts.get(c.id) ?? 0) + 1);
    }
    expect(counts.size).toBe(DECK.length);
    const legend = counts.get('unicornio')!;
    const common = counts.get('alma')!;
    expect(legend).toBeLessThan(common / 2);
  });

  it('mismo personaje, misma tribu o combinación; el reto es el mismo en los dos sentidos', () => {
    const [alma, dj, filosofo] = [cardById('alma')!, cardById('dj')!, cardById('filosofo')!];
    expect(matchCards(alma, alma).kind).toBe('twin');
    expect(matchCards(alma, dj).kind).toBe('kin');
    expect(matchCards(alma, filosofo).kind).toBe('mix');
    expect(matchCards(filosofo, alma).text).toBe(matchCards(alma, filosofo).text);
    expect(duoDare(alma, filosofo)).toBe(duoDare(filosofo, alma));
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
