// Juegos de Night: la carta de la noche, los retos y la ruleta para dos.
// Todo es determinista (sin base de datos): dos personas que hacen la misma cuenta ven lo mismo.

/** Hash FNV-1a de 32 bits: estable entre servidor y navegador. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Nombre normalizado para semillas: sin mayúsculas, acentos ni espacios de más. */
export const normName = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** La noche dura hasta las 6:00: a las 2 de la madrugada sigue siendo «la noche de ayer». */
export function nightKey(at = new Date(), timeZone = 'Europe/Madrid'): string {
  const d = new Date(at.getTime() - 6 * 3600_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

export type Element = 'fuego' | 'agua' | 'aire' | 'tierra';
export type NightCard = { id: string; glyph: string; name: string; el: Element; vibe: string };

/** 12 cartas en 4 elementos. Misma carta = gemelas; mismo elemento = afines. */
export const DECK: NightCard[] = [
  { id: 'sol', glyph: '☀', name: 'El Sol', el: 'fuego', vibe: 'Energía pura: siempre la primera en la pista.' },
  { id: 'rayo', glyph: 'ϟ', name: 'El Rayo', el: 'fuego', vibe: 'Impulsiva. Dice que sí antes de saber a qué.' },
  { id: 'corazon', glyph: '♥', name: 'El Corazón', el: 'fuego', vibe: 'Intensa. Si le gustas, lo vas a notar.' },
  { id: 'luna', glyph: '☾', name: 'La Luna', el: 'agua', vibe: 'Misteriosa. De conversaciones hasta que cierran.' },
  { id: 'ola', glyph: '≈', name: 'La Ola', el: 'agua', vibe: 'Va donde la lleve la noche.' },
  { id: 'perla', glyph: '◉', name: 'La Perla', el: 'agua', vibe: 'Tranquila por fuera, sorprendente por dentro.' },
  { id: 'estrella', glyph: '✦', name: 'La Estrella', el: 'aire', vibe: 'Brilla sin intentarlo. Todo el mundo la mira.' },
  { id: 'cometa', glyph: '☄', name: 'El Cometa', el: 'aire', vibe: 'Aparece, lo lía todo y desaparece.' },
  { id: 'nota', glyph: '♫', name: 'La Nota', el: 'aire', vibe: 'Vive en la música. Sabe todas las letras.' },
  { id: 'rosa', glyph: '✿', name: 'La Rosa', el: 'tierra', vibe: 'Detallista. Se acuerda de lo que le cuentas.' },
  { id: 'corona', glyph: '♛', name: 'La Corona', el: 'tierra', vibe: 'Segura de sí misma. Elige ella.' },
  { id: 'infinito', glyph: '∞', name: 'El Infinito', el: 'tierra', vibe: 'Leal. Las noches con ella no acaban.' },
];

export const EL_LABEL: Record<Element, string> = { fuego: 'Fuego', agua: 'Agua', aire: 'Aire', tierra: 'Tierra' };

/** La carta de esta noche de una persona (por su usuario o por un id anónimo del navegador). */
export function nightCard(who: string, key = nightKey()): NightCard {
  return DECK[hash(`card|${normName(who)}|${key}`) % DECK.length];
}

export type Match = { kind: 'twin' | 'kin' | 'mix'; title: string; text: string };

const MIX: Record<string, string> = {
  'agua|fuego': 'Agua y fuego: o saltan chispas o sale vapor. Solo hay una forma de saberlo.',
  'aire|fuego': 'Aire y fuego: se avivan el uno al otro. Peligro (del bueno).',
  'fuego|tierra': 'Fuego y tierra: uno pone la locura y el otro el plan.',
  'agua|aire': 'Agua y aire: tormenta perfecta. Nadie se aburre.',
  'agua|tierra': 'Agua y tierra: de esas combinaciones que crecen despacio.',
  'aire|tierra': 'Aire y tierra: uno sueña y el otro lo hace realidad.',
};

export function matchCards(a: NightCard, b: NightCard): Match {
  if (a.id === b.id) return { kind: 'twin', title: '¡Cartas gemelas!', text: `Los dos tenéis ${a.name}. Una entre doce: esto no es casualidad.` };
  if (a.el === b.el) return { kind: 'kin', title: `Mismo elemento: ${EL_LABEL[a.el]}`, text: 'Sois afines. Lo vais a notar en cuanto habléis un rato.' };
  return { kind: 'mix', title: `${a.name} + ${b.name}`, text: MIX[[a.el, b.el].sort().join('|')] ?? 'Combinación rara. Merece una conversación.' };
}

/** Reto para hacer juntos según las dos cartas: los dos ven el mismo. */
export const DUO_DARES = [
  'Contaos vuestra canción del verano y bailad 20 segundos de cada una.',
  'Adivinad la edad del otro. Quien más se aleje, invita a la siguiente.',
  'Haceos una foto juntos con la pose más seria posible.',
  'Cada uno dice una verdad y una mentira. El otro tiene que adivinar.',
  'Inventad un plan para el sábado en menos de un minuto.',
  'Piedra, papel o tijera al mejor de tres. El que pierde elige la canción.',
  'Contad algo que nadie de aquí sepa de vosotros.',
  'Brindad por algo que os haya pasado esta semana.',
];

export function duoDare(a: NightCard, b: NightCard, key = nightKey()): string {
  return DUO_DARES[hash(`dare|${[a.id, b.id].sort().join('|')}|${key}`) % DUO_DARES.length];
}

// ---------------------------------------------------------------------------
// Retos de la noche: para quien no sabe cómo arrancar
// ---------------------------------------------------------------------------
export type Challenge = { k: 'frase' | 'valiente' | 'juego'; text: string; pts: number };

export const CHALLENGE_LABEL: Record<Challenge['k'], string> = { frase: 'Entra con esta frase', valiente: 'Reto valiente', juego: 'Reto de juego' };

export const CHALLENGES: Challenge[] = [
  { k: 'frase', pts: 10, text: '«Tengo una teoría y necesito tu opinión: ¿piña en la pizza sí o no?»' },
  { k: 'frase', pts: 10, text: '«Me han retado a hablar con la persona con mejor estilo de aquí. No me hagas quedar mal.»' },
  { k: 'frase', pts: 10, text: '«Rápido: ¿cuál es la canción que te haría salir a bailar ahora mismo?»' },
  { k: 'frase', pts: 10, text: '«¿Me ayudas a ganar una apuesta? Dicen que no me atrevo a pedirte el Instagram.»' },
  { k: 'frase', pts: 10, text: '«Llevas toda la noche con cara de saber dónde está el mejor plan. ¿Me equivoco?»' },
  { k: 'frase', pts: 10, text: '«Tienes pinta de elegir montaña antes que playa. Demuéstrame que me equivoco.»' },
  { k: 'frase', pts: 15, text: '«Te propongo un juego: toca mi funda y dime cuánto coincidimos.»' },
  { k: 'valiente', pts: 20, text: 'Haz un cumplido sincero (que no sea físico) a alguien que no conozcas.' },
  { k: 'valiente', pts: 20, text: 'Pide a alguien que te recomiende una canción y pídela al DJ.' },
  { k: 'valiente', pts: 25, text: 'Invita a alguien a bailar la siguiente canción, sea la que sea.' },
  { k: 'valiente', pts: 25, text: 'Consigue que alguien nuevo toque tu funda esta noche.' },
  { k: 'juego', pts: 15, text: 'Encuentra a alguien con tu misma carta de la noche (o de tu mismo elemento).' },
  { k: 'juego', pts: 15, text: 'Haz que alguien haga tu juego «¿Cuánto coincidimos?» y saque más del 50 %.' },
  { k: 'juego', pts: 15, text: 'Adivina el signo de alguien en tres intentos. Si fallas, te toca invitar.' },
];

// ---------------------------------------------------------------------------
// Ruleta para dos: al guardaros el contacto, os toca hacer algo juntos
// ---------------------------------------------------------------------------
export const ROULETTE = [
  'Selfie juntos con la peor pose',
  'Bailad la próxima canción',
  'Brindad por un deseo cada uno',
  'Mandaos un audio de 10 s',
  'Poneos un apodo el uno al otro',
  'Elegid un plan y ponedle fecha',
  'Contad vuestra peor cita',
  'Pasaos vuestra canción favorita',
  'El que pierda a piedra, papel o tijera invita',
  'Haced una foto a algo random de esta noche',
];

/** Resultado de la tirada n para esta pareja. Los dos ven el mismo: la semilla son vuestros nombres. */
export function rouletteSpin(seed: string, n: number): number {
  return hash(`roulette|${seed}|${n}`) % ROULETTE.length;
}

/** Semilla de la pareja: los nombres de pila de los dos, ordenados. Da igual quién guarde a quién. */
export const pairSeed = (a: string, b: string) =>
  [a, b].map((n) => normName(n).replace(/^@/, '').split(' ')[0]).sort().join('|');
