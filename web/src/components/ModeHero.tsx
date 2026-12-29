import Link from 'next/link';
import { setView } from '@/app/(app)/actions';
import { activeView, nextScheduledChange, scheduledRule, VIEW_LABEL, VIEWS, type ProfileRow } from '@/lib/profile';

function when(d: Date, tz: string) {
  const time = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: tz });
  const day = d.toLocaleDateString('es-ES', { weekday: 'long', timeZone: tz });
  const today = new Date().toLocaleDateString('es-ES', { weekday: 'long', timeZone: tz });
  return day === today ? `hoy a las ${time}` : `el ${day} a las ${time}`;
}

export function ModeHero({ profile }: { profile: ProfileRow }) {
  const now = new Date();
  const view = activeView(profile, now);
  const o = profile.view_override;
  let reason: string;
  if (o && new Date(o.until) > now) reason = `Elegido a mano. Vuelve a la programación ${when(new Date(o.until), profile.timezone)}.`;
  else if (scheduledRule(profile, now)) {
    const n = nextScheduledChange(profile, now);
    reason = `Programado${n ? `. Cambia ${when(n, profile.timezone)}` : ''}.`;
  } else reason = profile.schedule_on ? 'Modo por defecto: ninguna franja coincide ahora.' : 'Modo fijo: la programación está desactivada.';

  return (
    <div className={`modehero ${view === 'social' ? '' : view}`}>
      <div>
        <p style={{ opacity: 0.8, fontSize: 15 }}>Si alguien toca tu funda ahora, verá</p>
        <div className="big" style={{ marginTop: 8 }}>{VIEW_LABEL[view]}</div>
        <p style={{ opacity: 0.8, fontSize: 14, marginTop: 10 }}>{reason}</p>
      </div>
      <div className="row">
        <form action={setView} className="seg" role="group" aria-label="Cambiar modo">
          {VIEWS.map((v) => (
            <button key={v} type="submit" name="view" value={v} className={v === view ? 'on' : ''} aria-pressed={v === view}>
              {VIEW_LABEL[v]}
            </button>
          ))}
        </form>
        <Link className="btn sm" style={{ background: 'rgba(255,255,255,.16)' }} href="/modos">Programar</Link>
      </div>
    </div>
  );
}
