// La Ruleta de Vayro: el reto para los dos justo después de guardaros.
// Picantona pero con gracia: se juega en un móvil, juntos, y "paso" siempre vale.

export type SegmentId = 'verdad' | 'reto' | 'confiesa' | 'prefieres' | 'foto' | 'impresion' | 'oido' | 'comodin';

export type Segment = { id: SegmentId; label: string; short: string; emoji: string; color: string; hint: string; prompts: string[] };

export const SEGMENTS: Segment[] = [
  {
    id: 'verdad',
    label: 'Verdad',
    short: 'Verdad',
    emoji: '🔥',
    color: '#8e1b2e',
    hint: 'Contestáis los dos. Sin mentir, que se nota.',
    prompts: [
      '¿Qué es lo primero que te ha llamado la atención de la otra persona?',
      'Del 1 al 10, ¿cuánto estás ligando ahora mismo?',
      '¿Cuál es tu mejor arma para ligar?',
      '¿Qué es lo más atrevido que has hecho en una noche de fiesta?',
      '¿Beso en la primera cita: sí, no o depende?',
      '¿Qué te pone más: que te hagan reír o que te miren fijamente?',
      '¿Cuánto tardarías en escribirle mañana a la otra persona?',
      '¿Qué es lo que más te gusta que te hagan cuando te gusta alguien?',
      '¿Cuál ha sido tu cita más desastrosa?',
      '¿Alguna vez has ligado con alguien en una boda?',
      '¿Qué canción pondrías para un momento a solas?',
      '¿Te has enamorado alguna vez de alguien en una sola noche?',
    ],
  },
  {
    id: 'reto',
    label: 'Reto',
    short: 'Reto',
    emoji: '😈',
    color: '#4a0c1a',
    hint: 'Si a alguno no le apetece, se pasa y se gira otra vez.',
    prompts: [
      'Bailad juntos la próxima canción, sin excusas.',
      'Dale un beso en la mejilla… lento.',
      'Mirad a los ojos durante 15 segundos sin reíros.',
      'Coge su mano hasta el siguiente giro.',
      'Hazle tu mejor piropo, como si fuera el último.',
      'Intercambiad una cosa (una pulsera, un anillo, la chaqueta) hasta el final de la noche.',
      'Imita cómo intentarías ligar con la otra persona si no la conocieras.',
      'Pedid una bebida para el otro sin preguntar qué quiere.',
      'Escríbele ahora mismo por el chat lo que no te atreves a decirle en voz alta.',
      'Abrazo de 10 segundos. Contad en voz alta.',
      'Enséñale la última foto de tu galería (sí, la última).',
      'Brindad cruzando los brazos, mirándoos a los ojos.',
    ],
  },
  {
    id: 'confiesa',
    label: 'Confiesa',
    short: 'Confiesa',
    emoji: '🤫',
    color: '#b3122f',
    hint: 'Lo que se dice aquí, aquí se queda.',
    prompts: [
      'Confiesa con cuántas personas has hablado esta noche antes que con esta.',
      'Confiesa lo que pensaste nada más verle.',
      'Confiesa a quién has stalkeado en redes esta semana.',
      'Confiesa la peor frase que has usado para ligar.',
      'Confiesa si alguna vez has escrito a tu ex de fiesta.',
      'Confiesa el sitio más raro donde has dado un beso.',
      'Confiesa algo que te dé vergüenza que te guste.',
      'Confiesa si has mirado sus labios en algún momento.',
      'Confiesa cuál es tu tipo… y si la otra persona encaja.',
      'Confiesa la última vez que te dieron calabazas.',
    ],
  },
  {
    id: 'prefieres',
    label: '¿Qué prefieres?',
    short: 'Prefieres',
    emoji: '🍒',
    color: '#5c1422',
    hint: 'Elegid a la vez, a la de tres.',
    prompts: [
      '¿Un beso por sorpresa o que te lo pidan?',
      '¿Cita en un bar o cena en casa?',
      '¿Mensaje de buenos días o de buenas noches?',
      '¿Que te miren mucho o que te hablen mucho?',
      '¿Bailar pegados o bailar haciendo el tonto?',
      '¿Liarte con alguien en una fiesta o en un viaje?',
      '¿Que te escriban al día siguiente o esperar tú a escribir?',
      '¿Primera cita con plan o improvisando?',
      '¿Notas de voz o mensajes eternos?',
      '¿Alguien que te haga reír o alguien que te ponga nervioso/a?',
    ],
  },
  {
    id: 'foto',
    label: 'Foto juntos',
    short: 'Foto',
    emoji: '📸',
    color: '#d9364f',
    hint: 'Se guarda en su ficha y en vuestros recuerdos. Cuando la vea, tiene que aceptarla.',
    prompts: [
      'Foto juntos poniendo cara de que os conocéis de toda la vida.',
      'Foto con la cara más seductora que tengáis.',
      'Foto haciendo como que os vais a dar un beso.',
      'Foto mejilla con mejilla.',
      'Foto como si fuera la portada de vuestra película.',
      'Foto con la pose de pareja de boda.',
      'Foto como si os acabaran de pillar.',
    ],
  },
  {
    id: 'impresion',
    label: 'Primera impresión',
    short: 'Impresión',
    emoji: '👀',
    color: '#7a1830',
    hint: 'Adivina y la otra persona dice si has acertado.',
    prompts: [
      'Adivina: ¿cuántas personas le han escrito esta semana?',
      'Adivina: ¿besa bien o se lo tiene creído?',
      'Adivina: ¿es de los que escriben al día siguiente?',
      'Adivina: ¿cuál es su bebida de esta noche?',
      'Adivina: ¿está soltero/a o «es complicado»?',
      'Adivina: ¿cuál ha sido su peor cita?',
      'Adivina: ¿a qué hora se va a ir a casa hoy?',
      'Adivina: ¿qué es lo que más le gusta de su cuerpo?',
      'Adivina: ¿se pone celoso/a?',
    ],
  },
  {
    id: 'oido',
    label: 'Al oído',
    short: 'Al oído',
    emoji: '💋',
    color: '#9b1f3a',
    hint: 'Se dice susurrando. Nadie más se entera.',
    prompts: [
      'Susúrrale lo que más te gusta de su cara.',
      'Susúrrale qué harías si fuera vuestra segunda cita.',
      'Susúrrale una canción que te recuerde a esta noche.',
      'Susúrrale un plan para la próxima vez que os veáis.',
      'Susúrrale algo que no te atreverías a decir en voz alta.',
      'Susúrrale un secreto tuyo que nadie de aquí sepa.',
      'Susúrrale cómo acabaría la noche si fuera una película.',
      'Susúrrale una palabra que le describa. Solo una.',
    ],
  },
  {
    id: 'comodin',
    label: 'Comodín',
    short: 'Comodín',
    emoji: '🎲',
    color: '#c2334f',
    hint: 'Premio. Tú decides.',
    prompts: [
      'Comodín: haz tú la pregunta que quieras, por picante que sea.',
      'Comodín: la otra persona te debe una bebida… o un baile.',
      'Comodín: elige tú el próximo reto y se lo pones.',
      'Comodín: tienes un «paso» guardado para cuando quieras.',
      'Comodín: la otra persona tiene que decirte un piropo ahora mismo.',
      'Comodín: elegís juntos dónde sería la primera cita.',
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
