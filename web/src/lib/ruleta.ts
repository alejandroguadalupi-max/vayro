// La Ruleta de Vayro: para romper el hielo con alguien que acabas de conocer.
// Se juega en un solo móvil, los dos juntos. Todo es voluntario: "paso" siempre vale.

export type SegmentId = 'pregunta' | 'confiesa' | 'reto' | 'prefieres' | 'foto' | 'impresion' | 'quien' | 'comodin';

export type Segment = { id: SegmentId; label: string; short: string; emoji: string; color: string; hint: string; prompts: string[] };

export const SEGMENTS: Segment[] = [
  {
    id: 'pregunta',
    label: 'Pregunta',
    short: 'Pregunta',
    emoji: '💬',
    color: '#8e1b2e',
    hint: 'Contesta tú primero y luego la otra persona.',
    prompts: [
      '¿Qué es lo más espontáneo que has hecho por alguien?',
      '¿Cuál es tu plan perfecto para un domingo?',
      '¿Qué canción te pone de buen humor sí o sí?',
      '¿Qué te hace gracia que a casi nadie le hace gracia?',
      '¿Cuál ha sido la mejor noche de tu vida (versión apta para contar)?',
      '¿Qué es lo primero que te fijas en alguien?',
      '¿Cuál es tu red flag favorita… en ti?',
      'Si mañana no trabajaras ni estudiaras, ¿a dónde te irías?',
      '¿Qué es algo que te encanta y te da un poco de vergüenza admitir?',
      '¿Cuál fue tu primer crush famoso?',
      '¿Qué serie verías otra vez desde cero?',
      '¿Eres más de planear o de improvisar?',
    ],
  },
  {
    id: 'confiesa',
    label: 'Confiesa',
    short: 'Confiesa',
    emoji: '🤫',
    color: '#4a0c1a',
    hint: 'Algo de verdad. Lo que se dice aquí, aquí se queda.',
    prompts: [
      'Confiesa la peor excusa que has puesto para no quedar con alguien.',
      'Confiesa algo que hayas stalkeado en redes esta semana.',
      'Confiesa tu mayor ridículo en una fiesta.',
      'Confiesa qué pensaste la primera vez que viste a la otra persona.',
      'Confiesa una mentira pequeña que sigues manteniendo.',
      'Confiesa el mensaje más vergonzoso que has enviado.',
      'Confiesa algo que nunca has contado en una primera cita.',
      'Confiesa a quién de tus ex le escribirías esta noche (sin hacerlo).',
      'Confiesa tu placer culpable musical.',
      'Confiesa lo que de verdad estabas haciendo antes de salir hoy.',
    ],
  },
  {
    id: 'reto',
    label: 'Reto',
    short: 'Reto',
    emoji: '🔥',
    color: '#a3233a',
    hint: 'Algo gracioso, nada que no queráis. Si no os apetece, se cambia.',
    prompts: [
      'Inventad juntos un saludo secreto y usadlo el resto de la noche.',
      'Elige una canción para que la otra persona la baile 10 segundos.',
      'Imita cómo crees que liga la otra persona.',
      'Mirada fija 15 segundos. El primero que se ría, pierde.',
      'Pide al DJ (o a alguien) la canción que la otra persona elija.',
      'Hazle un cumplido a la otra persona sin usar la palabra “guapo/a”.',
      'Enseña la última foto de tu galería (puedes saltar una).',
      'Decid a la vez el nombre de un sitio para vuestra próxima quedada.',
      'Dibujad el uno al otro en 20 segundos en las notas del móvil.',
      'Pon tu mejor cara de “me acaban de pedir el Instagram”.',
      'Brindad por algo que os hayáis inventado ahora mismo.',
    ],
  },
  {
    id: 'prefieres',
    label: '¿Qué prefieres?',
    short: 'Prefieres',
    emoji: '⚖️',
    color: '#5a0f1f',
    hint: 'Elegid los dos a la vez: 3, 2, 1…',
    prompts: [
      '¿Primera cita en un karaoke o en una cena tranquila?',
      '¿Que te escriban con audios de 3 minutos o con 40 mensajes seguidos?',
      '¿Playa de noche o terraza al atardecer?',
      '¿Perder el móvil una semana o no salir en un mes?',
      '¿Bailar fatal con mucha confianza o bien pero sin ganas?',
      '¿Plan improvisado a las 3 de la mañana o plan perfecto a las 9 de la noche?',
      '¿Que te presenten a sus amigos o a su familia primero?',
      '¿Leer siempre la mente de tu cita o que ella lea la tuya?',
      '¿Desayuno juntos o cena juntos?',
      '¿Ser el alma de la fiesta o el que se queda hasta el final?',
    ],
  },
  {
    id: 'foto',
    label: 'Foto juntos',
    short: 'Foto',
    emoji: '📸',
    color: '#6b1022',
    hint: 'Sacaos una foto juntos. Si queréis, la guardáis como recuerdo de esta noche.',
    prompts: [
      'Foto juntos poniendo la cara más seria del mundo.',
      'Foto juntos como si fuerais la portada de un disco.',
      'Selfie juntos imitando la pose del otro.',
      'Foto juntos como si os acabarais de enterar de un cotilleo.',
      'Foto juntos como pareja de película de los 90.',
      'Foto juntos, pero solo se puede ver media cara de cada uno.',
    ],
  },
  {
    id: 'impresion',
    label: 'Primera impresión',
    short: 'Impresión',
    emoji: '👀',
    color: '#3a0c17',
    hint: 'Sé sincero/a. Después le toca a la otra persona.',
    prompts: [
      '¿A qué crees que se dedica la otra persona? (sin preguntar)',
      '¿Qué música crees que escucha la otra persona?',
      '¿Qué emoji crees que más usa?',
      '¿Cuál crees que es su plan favorito un viernes?',
      '¿Cuántas veces crees que ha visto su serie favorita?',
      '¿Crees que es de los que contestan rápido o de los que dejan en visto?',
      '¿Qué crees que pidió en la barra hoy?',
      'Del 1 al 10, ¿cuánto crees que baila bien?',
    ],
  },
  {
    id: 'quien',
    label: '¿Quién de los dos?',
    short: 'Quién',
    emoji: '👉',
    color: '#7a1528',
    hint: 'Contad 3 y señalad a la vez.',
    prompts: [
      '¿Quién de los dos ligaría más esta noche?',
      '¿Quién de los dos llegaría tarde a la primera cita?',
      '¿Quién de los dos escribiría primero mañana?',
      '¿Quién de los dos se pone más celoso/a?',
      '¿Quién de los dos se pierde antes en una ciudad?',
      '¿Quién de los dos tiene más peligro en una boda?',
      '¿Quién de los dos aguantaría más sin mirar el móvil?',
      '¿Quién de los dos se enamora más rápido?',
    ],
  },
  {
    id: 'comodin',
    label: 'Comodín',
    short: 'Comodín',
    emoji: '🎁',
    color: '#c2334f',
    hint: 'Premio. Tú eliges.',
    prompts: [
      'Comodín: haz tú la pregunta que quieras a la otra persona.',
      'Comodín: la otra persona te debe una bebida (o un baile).',
      'Comodín: elige la próxima categoría y gira otra vez.',
      'Comodín: os pasáis el Instagram. Ya no hay excusa.',
      'Comodín: puedes saltarte la próxima pregunta que no te guste.',
      'Comodín: la otra persona elige la próxima canción que bailáis.',
    ],
  },
];

export const SEG_ANGLE = 360 / SEGMENTS.length;

/** Ángulo de giro para que el segmento i quede bajo la flecha (arriba), dando varias vueltas desde `from`. */
export function spinTo(from: number, i: number, turns = 5, jitter = 0): number {
  const target = (360 - (i * SEG_ANGLE + SEG_ANGLE / 2) + jitter + 360) % 360;
  const cur = ((from % 360) + 360) % 360;
  return from + turns * 360 + ((target - cur + 360) % 360);
}

/** Un reto que aún no haya salido en esta partida (si ya salieron todos, se vuelve a empezar). */
export function pickPrompt(seg: Segment, used: Set<string>, rnd = Math.random): string {
  const fresh = seg.prompts.filter((p) => !used.has(p));
  const pool = fresh.length ? fresh : seg.prompts;
  return pool[Math.floor(rnd() * pool.length)];
}
