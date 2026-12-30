import { activeView, nextScheduledChange, scheduledRule, type ProfileRow } from '@/lib/profile';
import { ModeSwitch } from './ModeSwitch';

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

  return <ModeSwitch view={view} reason={reason} />;
}
