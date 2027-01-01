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

/** Las tres próximas noches de fiesta (jueves, viernes y sábado), empezando por hoy si lo es. */
export function partyNights(today: string): string[] {
  const out: string[] = [];
  for (let i = 0; out.length < 3 && i < 10; i++) {
    const d = addDays(today, i);
    if (dow(d) >= 4) out.push(d);
  }
  return out;
}

/** "Jueves", "Viernes" o "Sábado" (con "Hoy" delante si es hoy). */
export function partyLabel(d: string, today: string): { day: string; sub: string } {
  const n = diff(d, today);
  const day = DOW_LONG[dow(d)];
  return { day: day[0].toUpperCase() + day.slice(1), sub: n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : `${Number(d.slice(8))}` };
}
