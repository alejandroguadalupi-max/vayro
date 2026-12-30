// Ligas Night: periodos y textos (sin dependencias de servidor).

export const PERIODS = { semana: 'Esta semana', mes: 'Este mes', siempre: 'Siempre' } as const;
export type Period = keyof typeof PERIODS;

export const isPeriod = (s: string | undefined): s is Period => !!s && s in PERIODS;

/** Primer día (YYYY-MM-DD) del periodo, a partir de la fecha local de hoy. */
export function periodStart(p: Period, today: string): string {
  if (p === 'siempre') return '2000-01-01';
  if (p === 'mes') return `${today.slice(0, 7)}-01`;
  const d = new Date(today + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export type RankRow = { profile_id: string; handle: string; display_name: string; photo_url: string | null; points: number; nights: number };

/** Puestos con empates: mismos puntos y noches, mismo puesto. */
export function withPlaces(rows: RankRow[]): (RankRow & { place: number })[] {
  let place = 0;
  return rows.map((r, i) => {
    const prev = rows[i - 1];
    if (!prev || prev.points !== r.points || prev.nights !== r.nights) place = i + 1;
    return { ...r, place };
  });
}

export const MEDAL = ['🥇', '🥈', '🥉'];
