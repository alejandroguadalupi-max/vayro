import type { Metadata } from 'next';
import { requireProfile } from '@/lib/dal';
import { SITE_URL } from '@/lib/env';
import { localDate } from '@/lib/contacts';
import { nightChip } from '@/lib/plans';
import { createClient } from '@/lib/supabase/server';
import { ShareLink } from './ShareLink';

export const metadata: Metadata = { title: 'RRPP' };

type Stats = {
  name: string; code: string; commission: number; people: number; people_30: number; clicks_30: number;
  by_venue: { venue: string; clicks: number }[]; going: { night: string; venue: string; people: number }[]; links: { venue: string }[];
};

export default async function RrppPage() {
  const me = await requireProfile('/rrpp');
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('promoter_stats');
  const s = (error ? null : data) as Stats | null;
  const today = localDate(me.timezone);

  if (!s) {
    return (
      <div className="wrap page rp" style={{ maxWidth: 620 }}>
        <h1>RRPP</h1>
        <p className="mute">Este panel es para relaciones públicas que venden entradas con Vayro. Si trabajas de RRPP y quieres tu enlace, habla con el equipo de Vayro.</p>
      </div>
    );
  }

  const url = `${SITE_URL}/r/${s.code}`;
  const nights = [...new Set(s.going.map((g) => g.night))];
  return (
    <div className="wrap page rp" style={{ maxWidth: 620 }}>
      <header className="rp-h">
        <small>Panel RRPP</small>
        <h1>{s.name}</h1>
      </header>

      <ShareLink url={url} code={s.code} />

      <div className="rp-kpis">
        <div><b>{s.people}</b><small>personas con tu enlace</small></div>
        <div><b>{s.people_30}</b><small>nuevas en 30 días</small></div>
        <div><b>{s.clicks_30}</b><small>clics en entradas (30 días)</small></div>
      </div>

      <section className="rp-sec">
        <h2>Tu gente esta semana</h2>
        {nights.length === 0 ? (
          <p className="mute small">Nadie de tu gente ha dicho aún a dónde sale. Comparte tu enlace en tus historias.</p>
        ) : (
          <ul className="rp-list">
            {nights.map((n) => (
              <li key={n}>
                <span className="rp-day">{nightChip(n, today)}</span>
                <span className="rp-vs">
                  {s.going.filter((g) => g.night === n).map((g) => <span key={g.venue}>{g.venue} <b>{g.people}</b></span>)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rp-sec">
        <h2>Clics en entradas por discoteca</h2>
        {s.by_venue.length === 0 ? (
          <p className="mute small">Todavía ningún clic en los últimos 30 días.</p>
        ) : (
          <ul className="rp-bars">
            {s.by_venue.map((v) => (
              <li key={v.venue}>
                <span>{v.venue}</span>
                <i style={{ width: `${Math.max(6, Math.round((v.clicks / s.by_venue[0].clicks) * 100))}%` }} />
                <b>{v.clicks}</b>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rp-sec">
        <h2>Tus enlaces de venta</h2>
        {s.links.length === 0 ? (
          <p className="mute small">Aún no tienes enlaces de venta propios. Mientras tanto, tu gente compra en la web de cada discoteca.</p>
        ) : (
          <p className="small">{s.links.map((l) => l.venue).join(' · ')}</p>
        )}
        <p className="mute small" style={{ marginTop: 10 }}>Solo ves totales: nunca quién es cada persona.{s.commission > 0 ? ` Tu comisión: ${s.commission} %.` : ''}</p>
      </section>
    </div>
  );
}
