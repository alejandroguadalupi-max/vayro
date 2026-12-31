// Juegos de Night: el personaje de cada uno y la ruleta para dos.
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

export type Tribe = 'fiesta' | 'calma' | 'caos' | 'corazon';
export type Rarity = 'comun' | 'rara' | 'legendaria';
export type NightCard = { id: string; glyph: string; name: string; tribe: Tribe; rarity: Rarity; vibe: string };

/**
 * Los personajes de la noche. Cada persona tiene el suyo para siempre (sale de su cuenta),
 * así que pasa a ser parte de su identidad: «yo soy El Fantasma, ¿y tú?».
 */
export const DECK: NightCard[] = [
  { id: 'alma', glyph: '🪩', name: 'El Alma de la Fiesta', tribe: 'fiesta', rarity: 'comun', vibe: 'Si no ha llegado, la fiesta no ha empezado.' },
  { id: 'dj', glyph: '🎧', name: 'El DJ Incomprendido', tribe: 'fiesta', rarity: 'comun', vibe: 'Tiene la playlist perfecta. Nadie le deja ponerla.' },
  { id: 'karaoke', glyph: '🎤', name: 'La Voz del Karaoke', tribe: 'fiesta', rarity: 'rara', vibe: 'Se sabe todas. Las canta todas. Sin excepción.' },
  { id: 'filosofo', glyph: '🌙', name: 'El Filósofo de las 4 AM', tribe: 'calma', rarity: 'comun', vibe: 'A partir de cierta hora, solo habla del sentido de la vida.' },
  { id: 'foto', glyph: '📸', name: 'El Fotógrafo Oficial', tribe: 'calma', rarity: 'comun', vibe: 'Sin sus fotos, esta noche no habría pasado.' },
  { id: 'confidente', glyph: '🫶', name: 'El Confidente', tribe: 'calma', rarity: 'rara', vibe: 'Diez minutos a su lado y ya le has contado tu vida.' },
  { id: 'fantasma', glyph: '👻', name: 'El Fantasma', tribe: 'caos', rarity: 'comun', vibe: 'Se va sin despedirse. Siempre. Nadie sabe cómo.' },
  { id: 'after', glyph: '🌅', name: 'El Rey del After', tribe: 'caos', rarity: 'comun', vibe: 'Para él la noche acaba cuando sale el sol. O más tarde.' },
  { id: 'planb', glyph: '🗺️', name: 'El del Plan B', tribe: 'caos', rarity: 'rara', vibe: 'Si cierra el bar, sabe exactamente dónde seguir.' },
  { id: 'romantico', glyph: '💘', name: 'El Romántico', tribe: 'corazon', rarity: 'comun', vibe: 'Se enamora tres veces por noche. Las tres de verdad.' },
  { id: 'pista', glyph: '💃', name: 'La Estrella de la Pista', tribe: 'corazon', rarity: 'comun', vibe: 'Baila como si nadie mirase. Todos miran.' },
  { id: 'unicornio', glyph: '🦄', name: 'El Unicornio', tribe: 'corazon', rarity: 'legendaria', vibe: 'Uno entre muchos. Si lo encuentras, pide un deseo.' },
];

export const TRIBE_LABEL: Record<Tribe, string> = { fiesta: 'Fiesta', calma: 'Calma', caos: 'Caos', corazon: 'Corazón' };
export const RARITY_LABEL: Record<Rarity, string> = { comun: 'Común', rara: 'Rara', legendaria: 'Legendaria' };
const WEIGHT: Record<Rarity, number> = { comun: 10, rara: 5, legendaria: 2 };
const TOTAL = DECK.reduce((a, c) => a + WEIGHT[c.rarity], 0);

/** El personaje de alguien: fijo para siempre, sale de su id de cuenta (o del id anónimo del navegador). */
export function characterFor(id: string): NightCard {
  let n = hash(`char|${id}`) % TOTAL;
  for (const c of DECK) {
    n -= WEIGHT[c.rarity];
    if (n < 0) return c;
  }
  return DECK[0];
}

export const cardById = (id: string) => DECK.find((c) => c.id === id) ?? null;

export type Match = { kind: 'twin' | 'kin' | 'mix'; title: string; text: string };

const MIX: Record<string, string> = {
  'calma|fiesta': 'Fiesta y Calma: uno enciende la noche y el otro hace que merezca la pena.',
  'caos|fiesta': 'Fiesta y Caos: esta noche no va a acabar bien. Va a acabar genial.',
  'corazon|fiesta': 'Fiesta y Corazón: la pista es vuestra. Lo demás, ya se verá.',
  'calma|caos': 'Calma y Caos: uno lo lía y el otro lo arregla. Pareja clásica.',
  'calma|corazon': 'Calma y Corazón: de esas conversaciones que se alargan hasta que cierran.',
  'caos|corazon': 'Caos y Corazón: peligro del bueno. Mucho cuidado.',
};

export function matchCards(a: NightCard, b: NightCard): Match {
  if (a.id === b.id) return { kind: 'twin', title: '¡Sois el mismo personaje!', text: `Los dos sois ${a.name}. Pasa muy pocas veces: si os intercambiáis las tarjetas, queda marcado en vuestra agenda.` };
  if (a.tribe === b.tribe) return { kind: 'kin', title: `Misma tribu: ${TRIBE_LABEL[a.tribe]}`, text: 'Sois de la misma tribu. Lo vais a notar en cuanto habléis un rato.' };
  return { kind: 'mix', title: `${a.name} + ${b.name}`, text: MIX[[a.tribe, b.tribe].sort().join('|')] ?? 'Combinación rara. Merece una conversación.' };
}

/** Reto para hacer juntos según los dos personajes: los dos ven el mismo. */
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

export function duoDare(a: NightCard, b: NightCard): string {
  return DUO_DARES[hash(`dare|${[a.id, b.id].sort().join('|')}`) % DUO_DARES.length];
}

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
