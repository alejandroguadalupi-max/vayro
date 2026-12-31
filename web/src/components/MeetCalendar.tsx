'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Avatar } from './Avatar';
import { Icon } from './Icon';

export type Met = { id: string; name: string; photo: string | null; day: string };

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DOW = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const ym = (d: string) => d.slice(0, 7);
function shift(month: string, k: number): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + k, 1)).toISOString().slice(0, 7);
}
function longDay(d: string) {
  const [y, m, n] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, n)).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

/** Calendario de la gente que has conocido: cada día con alguien guardado se ilumina. */
export function MeetCalendar({ people, today }: { people: Met[]; today: string }) {
  const byDay = useMemo(() => {
    const m = new Map<string, Met[]>();
    for (const p of people) m.set(p.day, [...(m.get(p.day) ?? []), p]);
    return m;
  }, [people]);
  const latestThisMonth = [...byDay.keys()].filter((d) => ym(d) === ym(today)).sort().pop();
  const [month, setMonth] = useState(ym(today));
  const [sel, setSel] = useState<string | null>(byDay.has(today) ? today : latestThisMonth ?? null);

  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // semana empieza en lunes
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  const inMonth = people.filter((p) => ym(p.day) === month);
  const nights = new Set(inMonth.map((p) => p.day)).size;
  const earliest = people.length ? ym(people.map((p) => p.day).sort()[0]) : month;
  const list = sel ? byDay.get(sel) ?? [] : [];

  const go = (k: number) => {
    const nm = shift(month, k);
    setMonth(nm);
    setSel([...byDay.keys()].filter((d) => ym(d) === nm).sort().pop() ?? null);
  };

  return (
    <section className="mcal">
      <header className="mcal-h">
        <button type="button" className="icobtn" onClick={() => go(-1)} disabled={month <= earliest} aria-label="Mes anterior"><Icon name="back" /></button>
        <div>
          <b>{MONTHS[m - 1]} {y !== Number(today.slice(0, 4)) ? y : ''}</b>
          <small>{inMonth.length ? `${inMonth.length} ${inMonth.length === 1 ? 'persona' : 'personas'} · ${nights} ${nights === 1 ? 'noche' : 'noches'}` : 'Nadie todavía'}</small>
        </div>
        <button type="button" className="icobtn" onClick={() => go(1)} disabled={month >= ym(today)} aria-label="Mes siguiente"><Icon name="chev" /></button>
      </header>
      <div className="mcal-g" role="grid" aria-label={`${MONTHS[m - 1]} ${y}`}>
        {DOW.map((d) => <span key={d} className="mcal-dow" aria-hidden>{d}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={`x${i}`} />;
          const ppl = byDay.get(d) ?? [];
          const n = ppl.length;
          return (
            <button
              key={d}
              type="button"
              className={`mcal-d ${n ? 'has' : ''} ${d === today ? 'today' : ''} ${d === sel ? 'sel' : ''} ${d > today ? 'future' : ''}`}
              onClick={() => n && setSel(d)}
              disabled={!n}
              aria-label={n ? `${longDay(d)}: ${n} ${n === 1 ? 'persona' : 'personas'}` : longDay(d)}
              style={n ? { ['--h' as string]: Math.min(1, 0.35 + n * 0.2) } : undefined}
            >
              {n && ppl[0].photo ? (
                <span className="mcal-ph">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ppl[0].photo} alt="" loading="lazy" />
                </span>
              ) : null}
              <span className="mcal-n">{Number(d.slice(8))}</span>
              {n > 1 && <i className="mcal-c">{n}</i>}
            </button>
          );
        })}
      </div>
      {sel && list.length > 0 && (
        <div className="mcal-day">
          <p className="mcal-dt">{sel === today ? 'Hoy' : longDay(sel)}</p>
          <div className="faces">
            {list.map((c) => (
              <Link key={c.id} href={`/contactos/${c.id}`} className="face">
                <Avatar name={c.name} photoUrl={c.photo} size="md" />
                <span>{c.name.split(' ')[0]}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
