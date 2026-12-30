import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { heat, isMonth, monthGrid, monthLabel, monthRange, shiftMonth, streak } from '@/lib/calendar';
import { localDate, relativeDay, SOURCE_LABEL, type ContactRow } from '@/lib/contacts';

export const metadata: Metadata = { title: 'Calendario' };

type Row = Pick<ContactRow, 'id' | 'name' | 'category' | 'met_on' | 'place' | 'event' | 'mode' | 'source' | 'card'>;
const DOW = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ mes?: string; dia?: string }> }) {
  const me = await requireProfile('/calendario');
  const sp = await searchParams;
  const today = localDate(me.timezone);
  const ym = isMonth(sp.mes) ? sp.mes : today.slice(0, 7);
  const day = sp.dia && /^\d{4}-\d{2}-\d{2}$/.test(sp.dia) && sp.dia.startsWith(ym) ? sp.dia : ym === today.slice(0, 7) ? today : null;
  const { from, to } = monthRange(ym);

  const supabase = await createClient();
  const [{ data }, { data: recentDays }] = await Promise.all([
    supabase.from('contacts').select('id,name,category,met_on,place,event,mode,source,card').gte('met_on', from).lt('met_on', to).order('created_at').limit(2000),
    supabase.from('contacts').select('met_on').gte('met_on', localDate(me.timezone, -120)).limit(5000),
  ]);
  const rows = (data ?? []) as Row[];
  const byDay = new Map<string, Row[]>();
  for (const r of rows) byDay.set(r.met_on, [...(byDay.get(r.met_on) ?? []), r]);
  const activeDays = byDay.size;
  const nights = rows.filter((r) => r.mode === 'night').length;
  const run = streak(new Set((recentDays ?? []).map((r) => r.met_on as string)), today);
  const selected = day ? byDay.get(day) ?? [] : [];
  const href = (patch: { mes?: string; dia?: string }) => `/calendario?${new URLSearchParams({ mes: patch.mes ?? ym, ...(patch.dia ? { dia: patch.dia } : {}) })}`;

  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <div className="ph">
        <div>
          <h1>Calendario</h1>
          <p>Los días en que conociste a alguien. Toca un día para ver a quién.</p>
        </div>
      </div>

      <div className="grid3" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 10 }}>
        <div className="card flat"><div className="kpi">{rows.length}</div><p className="small mute">personas este mes</p></div>
        <div className="card flat"><div className="kpi">{activeDays}</div><p className="small mute">días con encuentros</p></div>
        <div className="card flat"><div className="kpi">{run}</div><p className="small mute">{run === 1 ? 'día de racha' : 'días de racha'}</p></div>
      </div>

      <div className="card cal" style={{ marginTop: 16 }}>
        <div className="row between">
          <Link className="icobtn" href={href({ mes: shiftMonth(ym, -1) })} aria-label="Mes anterior"><Icon name="back" /></Link>
          <h3>{monthLabel(ym)}</h3>
          <Link className="icobtn" href={href({ mes: shiftMonth(ym, 1) })} aria-label="Mes siguiente"><Icon name="chev" /></Link>
        </div>
        <div className="calgrid" role="grid" aria-label={monthLabel(ym)}>
          {DOW.map((d) => <span key={d} className="caldow" role="columnheader">{d}</span>)}
          {monthGrid(ym).flat().map((c) => {
            const list = byDay.get(c.date) ?? [];
            const night = list.some((r) => r.mode === 'night');
            const cls = ['calday', `h${heat(list.length)}`, c.inMonth ? '' : 'out', c.date === today ? 'today' : '', c.date === day ? 'sel' : '', night ? 'night' : ''].filter(Boolean).join(' ');
            return c.inMonth ? (
              <Link key={c.date} className={cls} href={href({ dia: c.date })} role="gridcell" aria-label={`${c.day}: ${list.length} ${list.length === 1 ? 'persona' : 'personas'}`} scroll={false}>
                <span>{c.day}</span>
                {list.length > 0 && <b>{list.length}</b>}
              </Link>
            ) : (
              <span key={c.date} className={cls} aria-hidden="true"><span>{c.day}</span></span>
            );
          })}
        </div>
        <div className="row small mute" style={{ marginTop: 12, gap: 14 }}>
          <span className="row" style={{ gap: 6 }}><i className="legend h1" />1</span>
          <span className="row" style={{ gap: 6 }}><i className="legend h2" />2–3</span>
          <span className="row" style={{ gap: 6 }}><i className="legend h4" />7+</span>
          <span className="row" style={{ gap: 6 }}><i className="legend nightdot" />Hubo Night</span>
          {nights > 0 && <span>· {nights} en modo Night</span>}
        </div>
      </div>

      {day && (
        <div style={{ marginTop: 18 }}>
          <p className="sec-t" style={{ marginTop: 0 }}>
            {new Date(day + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })} · {relativeDay(day, today)}
          </p>
          {selected.length === 0 ? (
            <div className="empty"><p>Ese día no guardaste a nadie.</p></div>
          ) : (
            <div className="list">
              {selected.map((c) => (
                <Link className="li" key={c.id} href={`/contactos/${c.id}`} style={{ textDecoration: 'none' }}>
                  <Avatar name={c.name} photoUrl={c.card?.photoUrl} />
                  <span className="t"><b>{c.name}</b><span>{[c.category, c.event || c.place, SOURCE_LABEL[c.source]].filter(Boolean).join(' · ')}</span></span>
                  {c.mode === 'night' && <span className="tag night"><Icon name="moon" size={13} /> Night</span>}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
