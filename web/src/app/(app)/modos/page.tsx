import type { Metadata } from 'next';
import Link from 'next/link';
import { ModeHero } from '@/components/ModeHero';
import { requireProfile } from '@/lib/dal';
import { BLOCK_KEYS, BLOCK_LABEL, NIGHT_HIDDEN, visibilityFor } from '@/lib/profile';
import { Icon } from '@/components/Icon';
import { ScheduleEditor } from './ScheduleEditor';

export const metadata: Metadata = { title: 'Modos' };

export default async function ModesPage() {
  const me = await requireProfile('/modos');
  const s = visibilityFor(me.visibility, 'social');
  const n = visibilityFor(me.visibility, 'night');
  const b = visibilityFor(me.visibility, 'business');
  return (
    <div className="wrap page">
      <div className="ph">
        <div>
          <h1>Modos</h1>
          <p>Una sola dirección en tu funda. El servidor decide qué perfil enseñar según el modo activo.</p>
        </div>
      </div>
      <div className="dgrid">
        <div className="stack">
          <ModeHero profile={me} />
          <ScheduleEditor initial={{ schedule_on: me.schedule_on, default_view: me.default_view, schedule: me.schedule ?? [], timezone: me.timezone }} />
        </div>
        <div className="stack">
          <div className="card">
            <h3>Qué ve cada modo</h3>
            <p className="mute small" style={{ marginTop: 4 }}>Night hereda Social, pero oculta siempre apellido, ciudad, datos profesionales y contacto.</p>
            <div style={{ overflowX: 'auto', marginTop: 10 }}>
              <table>
                <thead><tr><th>Bloque</th><th className="c">Social</th><th className="c">Night</th><th className="c">Business</th></tr></thead>
                <tbody>
                  {BLOCK_KEYS.map((k) => (
                    <tr key={k}>
                      <td>{BLOCK_LABEL[k]}</td>
                      <td className="c">{s[k] ? <Icon name="check" /> : <span className="mute">—</span>}</td>
                      <td className="c">{NIGHT_HIDDEN.includes(k) ? <span className="mute small">Oculto</span> : n[k] ? <Icon name="check" /> : <span className="mute">—</span>}</td>
                      <td className="c">{b[k] ? <Icon name="check" /> : <span className="mute">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Link className="btn sec sm" style={{ marginTop: 14 }} href="/editor">Cambiar en el editor</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
