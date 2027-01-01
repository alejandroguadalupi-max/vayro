const DOW = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const DOW_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const dow = (d: string) => new Date(d + 'T12:00:00Z').getUTCDay();
const diff = (d: string, today: string) => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 864e5);

export function addDays(d: string, n: number): string {
  return new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
}

/** "Hoy", "Mañana" o "vie 9". */
export function nightChip(d: string, today: string): string {
  const n = diff(d, today);
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Mañana';
  return `${DOW[dow(d)]} ${Number(d.slice(8))}`;
}

/** "esta noche", "mañana" o "el sábado". */
export function nightPhrase(d: string, today: string): string {
  const n = diff(d, today);
  if (n === 0) return 'esta noche';
  if (n === 1) return 'mañana';
  return `el ${DOW_LONG[dow(d)]}${n >= 7 ? ' ' + Number(d.slice(8)) : ''}`;
}

/** La noche que se abre por defecto: hoy si es jueves, viernes o sábado; si no, el próximo viernes. */
export function defaultNight(today: string): string {
  const w = dow(today);
  if (w >= 4) return today;
  return addDays(today, 5 - w);
}

/**
 * Jueves, viernes y sábado de ESTA semana (de lunes a domingo). Los de la semana siguiente
 * no aparecen hasta el lunes: nunca se mezclan dos semanas.
 */
export function partyNights(today: string): string[] {
  const w = dow(today) || 7; // lunes = 1 … domingo = 7
  const thu = addDays(today, 4 - w);
  return [thu, addDays(thu, 1), addDays(thu, 2)];
}

/** La noche que se abre: hoy si es de fiesta; si no, la próxima de la semana; el domingo, la de ayer. */
export function pickParty(today: string): string {
  const ns = partyNights(today);
  return ns.find((d) => d >= today) ?? ns[2];
}

/** "Jueves", "Viernes" o "Sábado" (con "Hoy" delante si es hoy). */
export function partyLabel(d: string, today: string): { day: string; sub: string } {
  const n = diff(d, today);
  const day = DOW_LONG[dow(d)];
  return { day: day[0].toUpperCase() + day.slice(1), sub: n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : n === -1 ? 'Ayer' : `${Number(d.slice(8))}` };
}
