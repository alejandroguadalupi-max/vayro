/** Clave para agrupar la misma fiesta aunque se escriba distinto ("Kapital", "kápital ", "KAPITAL!"). */
export function placeKey(place: string): string {
  return place
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\b(discoteca|disco|club|sala|fiesta|la|el|the)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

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
