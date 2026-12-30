'use client';

import { useMemo, useState, useTransition } from 'react';
import { Icon } from '@/components/Icon';
import { scheduledView, toMinutes, VIEW_LABEL, VIEWS, type ScheduleRule, type View } from '@/lib/profile';
import { saveSchedule } from './actions';

const DAYS: [number, string][] = [[1, 'L'], [2, 'M'], [3, 'X'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']];
const COLOR: Record<View, string> = { night: 'var(--night)', business: 'var(--biz)' };
const rid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Math.random()).slice(2));
const PRESETS: { name: string; desc: string; make: () => Pick<State, 'default_view' | 'schedule'> }[] = [
  {
    name: 'Trabajo y noche',
    desc: 'Business de lunes a viernes de 9 a 19, Night el resto.',
    make: () => ({ default_view: 'night', schedule: [{ id: rid(), view: 'business', days: [1, 2, 3, 4, 5], from: '09:00', to: '19:00' }] }),
  },
  {
    name: 'Solo fines de semana',
    desc: 'Night jueves, viernes y sábado de 21 a 6. Business el resto.',
    make: () => ({ default_view: 'business', schedule: [{ id: rid(), view: 'night', days: [4, 5, 6], from: '21:00', to: '06:00' }] }),
  },
  {
    name: 'Noches siempre',
    desc: 'Night todos los días de 20 a 6, Business de día.',
    make: () => ({ default_view: 'business', schedule: [{ id: rid(), view: 'night', days: [0, 1, 2, 3, 4, 5, 6], from: '20:00', to: '06:00' }] }),
  },
];

type State = { schedule_on: boolean; default_view: View; schedule: ScheduleRule[]; timezone: string };

/** Barras de la semana calculadas en la zona horaria UTC "ficticia": solo importan día y hora locales. */
function weekRuns(s: State) {
  const src = { ...s, timezone: 'UTC' };
  return DAYS.map(([dow, label]) => {
    const runs: { v: View; n: number }[] = [];
    // 4 de enero de 1970 fue domingo (dow 0)
    const base = Date.UTC(1970, 0, 4 + dow);
    for (let slot = 0; slot < 96; slot++) {
      const v = scheduledView(src, new Date(base + slot * 15 * 60_000));
      const last = runs[runs.length - 1];
      if (last && last.v === v) last.n++;
      else runs.push({ v, n: 1 });
    }
    return { label, runs };
  });
}

export function ScheduleEditor({ initial }: { initial: State }) {
  const [s, setS] = useState<State>(initial);
  const [saved, setSaved] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);
  const week = useMemo(() => weekRuns(s), [s]);

  const upd = (id: string, patch: Partial<ScheduleRule>) => setS((x) => ({ ...x, schedule: x.schedule.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  const add = () =>
    setS((x) => ({ ...x, schedule: [...x.schedule, { id: rid(), view: x.default_view === 'night' ? 'business' : 'night', days: [1, 2, 3, 4, 5], from: '09:00', to: '19:00' }] }));

  const save = () =>
    start(async () => {
      const r = await saveSchedule(s);
      if (r.ok) {
        setSaved(s);
        setMsg({ ok: true, text: 'Programación guardada.' });
      } else setMsg({ ok: false, text: r.error ?? 'No se pudo guardar.' });
    });

  return (
    <div className="card">
      <div className="row between" style={{ flexWrap: 'nowrap' }}>
        <div>
          <h3>Programación</h3>
          <p className="mute small" style={{ marginTop: 4 }}>Si cambias de modo a mano, se respeta hasta el siguiente cambio programado. Zona horaria: {s.timezone}.</p>
        </div>
        <span className="tg">
          <input type="checkbox" checked={s.schedule_on} onChange={(e) => setS((x) => ({ ...x, schedule_on: e.target.checked }))} aria-label="Programación activa" />
          <i />
        </span>
      </div>

      {s.schedule_on && (
        <div style={{ marginTop: 16 }}>
          <p className="sec-t" style={{ marginTop: 0 }}>Empieza rápido</p>
          <div className="presets">
            {PRESETS.map((p) => (
              <button key={p.name} type="button" className="preset" onClick={() => setS((x) => ({ ...x, ...p.make() }))}>
                <b>{p.name}</b>
                <span>{p.desc}</span>
              </button>
            ))}
          </div>
          {s.schedule.map((r) => (
            <div key={r.id} className="card flat" style={{ padding: 14, marginTop: 10 }}>
              <div className="row between">
                <select className="in" style={{ width: 'auto' }} value={r.view} onChange={(e) => upd(r.id, { view: e.target.value as View })} aria-label="Modo">
                  {VIEWS.map((v) => <option key={v} value={v}>{VIEW_LABEL[v]}</option>)}
                </select>
                <span className="row" style={{ gap: 6 }}>
                  <input className="in" type="time" style={{ width: 'auto' }} value={r.from} onChange={(e) => upd(r.id, { from: e.target.value })} aria-label="Desde" />
                  a
                  <input className="in" type="time" style={{ width: 'auto' }} value={r.to} onChange={(e) => upd(r.id, { to: e.target.value })} aria-label="Hasta" />
                </span>
                <button type="button" className="icobtn" aria-label="Borrar franja" onClick={() => setS((x) => ({ ...x, schedule: x.schedule.filter((y) => y.id !== r.id) }))}><Icon name="close" /></button>
              </div>
              <div className="chips" style={{ marginTop: 10 }}>
                {DAYS.map(([d, l]) => {
                  const on = r.days.includes(d);
                  return (
                    <button key={d} type="button" className={`chip ${on ? 'on' : ''}`} style={{ minWidth: 40, justifyContent: 'center' }} aria-pressed={on}
                      onClick={() => upd(r.id, { days: on ? r.days.filter((x) => x !== d) : [...r.days, d] })}>{l}</button>
                  );
                })}
              </div>
              {r.from && r.to && toMinutes(r.from) > toMinutes(r.to) && <p className="hint">Cruza la medianoche: termina al día siguiente.</p>}
              {r.from === r.to && <p className="errmsg">Inicio y fin iguales: esta franja no se aplicaría nunca.</p>}
              {!r.days.length && <p className="errmsg">Elige al menos un día.</p>}
            </div>
          ))}
          <div className="row" style={{ marginTop: 12 }}>
            {s.schedule.length < 12 && <button type="button" className="btn sec sm" onClick={add}><Icon name="plus" />Añadir franja</button>}
            <span style={{ flex: 1 }} />
            <label className="row small" style={{ gap: 8 }}>
              Resto del tiempo
              <select className="in" style={{ width: 'auto' }} value={s.default_view} onChange={(e) => setS((x) => ({ ...x, default_view: e.target.value as View }))} aria-label="Modo por defecto">
                {VIEWS.map((v) => <option key={v} value={v}>{VIEW_LABEL[v]}</option>)}
              </select>
            </label>
          </div>
          <p className="sec-t">Tu semana</p>
          <div className="week">
            {week.map((d) => (
              <div className="wk" key={d.label}>
                <span>{d.label}</span>
                <div className="trk">{d.runs.map((r, i) => <i key={i} style={{ width: `${(r.n / 96) * 100}%`, background: COLOR[r.v] }} title={VIEW_LABEL[r.v]} />)}</div>
              </div>
            ))}
            <div className="wk ax"><span /><div className="trk" style={{ background: 'none' }}><b style={{ left: 0 }}>0h</b><b style={{ left: '25%' }}>6h</b><b style={{ left: '50%' }}>12h</b><b style={{ left: '75%' }}>18h</b><b style={{ left: '100%' }}>24h</b></div></div>
          </div>
          <div className="row small mute" style={{ marginTop: 10 }}>
            {VIEWS.map((v) => <span key={v}><span className="dot" style={{ background: COLOR[v] }} /> {VIEW_LABEL[v]}</span>)}
          </div>
        </div>
      )}

      {!s.schedule_on && (
        <label className="row small" style={{ gap: 8, marginTop: 14 }}>
          Modo fijo
          <select className="in" style={{ width: 'auto' }} value={s.default_view} onChange={(e) => setS((x) => ({ ...x, default_view: e.target.value as View }))}>
            {VIEWS.map((v) => <option key={v} value={v}>{VIEW_LABEL[v]}</option>)}
          </select>
        </label>
      )}

      <div className="row between" style={{ marginTop: 18 }}>
        <span role="status" className={msg ? (msg.ok ? 'formok' : 'formerr') : 'dirty'} style={{ margin: 0 }}>{msg && !dirty ? msg.text : msg && !msg.ok ? msg.text : dirty ? 'Cambios sin guardar.' : ''}</span>
        <button type="button" className="btn acc" disabled={!dirty || pending} onClick={save}>{pending ? 'Guardando…' : 'Guardar programación'}</button>
      </div>
    </div>
  );
}
