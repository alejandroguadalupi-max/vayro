// Calendario de encuentros. Fechas como texto YYYY-MM-DD, sin zonas horarias.

export type Cell = { date: string; day: number; inMonth: boolean };

const iso = (d: Date) => d.toISOString().slice(0, 10);

export const isMonth = (s: string | undefined): s is string => !!s && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

export function shiftMonth(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return iso(d).slice(0, 7);
}

/** Semanas (de lunes a domingo) que cubren el mes. */
export function monthGrid(ym: string): Cell[][] {
  const [y, m] = ym.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = new Date(first);
  start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  const weeks: Cell[][] = [];
  const d = new Date(start);
  do {
    const w: Cell[] = [];
    for (let i = 0; i < 7; i++) {
      w.push({ date: iso(d), day: d.getUTCDate(), inMonth: d.getUTCMonth() === m - 1 });
      d.setUTCDate(d.getUTCDate() + 1);
    }
    weeks.push(w);
  } while (d.getUTCMonth() === m - 1);
  return weeks;
}

export const monthRange = (ym: string) => ({ from: `${ym}-01`, to: `${shiftMonth(ym, 1)}-01` });

export function monthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const s = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Intensidad de color de 0 a 4 según el número de encuentros del día. */
export const heat = (n: number) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);

/** Racha de días seguidos con algún encuentro que termina en `today` o el día anterior. */
export function streak(days: Set<string>, today: string): number {
  const d = new Date(today + 'T00:00:00Z');
  if (!days.has(today)) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  while (days.has(iso(d))) {
    n++;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}
