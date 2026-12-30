export const PHRASES: Record<string, string[]> = {
  Preguntas: ['¿Cuál es la canción que nunca te saltas?', '¿Plan perfecto de domingo?', '¿Qué es lo último que te hizo reír de verdad?', '¿Montaña o mar, y por qué te equivocas?'],
  Coquetas: ['Te aviso: sonrío más de lo que contesto.', 'Si me invitas a bailar, prometo no pisarte. Mucho.', 'Soy mejor en persona que en foto. Compruébalo.'],
  Divertidas: ['Bailo fatal pero con muchísima convicción.', 'Cocino una tortilla que ha terminado amistades.', 'Mi superpoder: encontrar el único bar abierto a las 3.'],
  Descaradas: ['Si has llegado hasta aquí, ya me debes una conversación.', 'No pido el número. Lo consigo con un toque.', 'Te reto a que me hagas una pregunta mejor que esta.'],
  Irónicas: ['Perfil verificado por mi madre.', 'Leo los términos y condiciones. Por diversión.', 'Mi plan de cinco años es encontrar mis llaves.'],
  Románticas: ['Sigo creyendo en las conversaciones que se alargan hasta que cierran el bar.', 'Me gustan las canciones que suenan mejor a dos.'],
  Absurdas: ['Tengo una teoría sobre las palomas y necesito público.', 'Estoy entrenando para unas olimpiadas de siestas.'],
};

export const SEEKING_OPTIONS = ['', 'Conocer gente nueva', 'Hacer amigos', 'Un plan para esta noche', 'Ver qué surge', 'Algo serio'];
export const COVER_COLORS = ['#2F45FF', '#0E0F12', '#FF8FA3', '#0B7A75', '#C2410C', '#A9B5A0', '#7C5CFF'];

/** Pares «esto o aquello» para el juego de Night. */
export const GAME_PAIRS: [string, string][] = [
  ['Playa', 'Montaña'],
  ['Café', 'Copa'],
  ['Perro', 'Gato'],
  ['Madrugar', 'Trasnochar'],
  ['Dulce', 'Salado'],
  ['Pizza', 'Sushi'],
  ['Audio', 'Mensaje'],
  ['Reggaetón', 'Techno'],
  ['Bailar', 'Mirar desde la barra'],
  ['Plan improvisado', 'Todo organizado'],
  ['Peli en casa', 'Salir a cenar'],
  ['Viaje en furgo', 'Hotel con vistas'],
  ['Primera cita: café', 'Primera cita: aventura'],
  ['Serie de miedo', 'Comedia'],
  ['Verano', 'Invierno'],
  ['Netflix', 'Concierto'],
];

/** Frases para romper el hielo cuando os acabáis de conocer en persona. */
export const OPENERS: string[] = [
  'Haz mi juego y dime cuánto coincidimos. Si sale más del 70 %, invitas tú.',
  'Te he pasado mi tarjeta. Ahora te toca a ti: ¿playa o montaña?',
  'Tengo una teoría: la gente que elige café antes que copa es más interesante. ¿Me la confirmas?',
  'Dime tu canción del momento y te digo si podemos ser amigos.',
  'Si tuvieras que describir esta noche en tres palabras, ¿cuáles serían?',
  '¿Qué es lo más espontáneo que has hecho este año?',
  'Apuesta: adivino tu signo en tres intentos. Si fallo, te debo una.',
  'Mírame la tarjeta y dime qué te ha llamado la atención. Yo empiezo con lo tuyo.',
];
