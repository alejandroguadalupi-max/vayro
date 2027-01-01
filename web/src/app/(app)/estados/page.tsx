import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { StoryRow, type FeedItem } from '@/components/Stories';
import { requireProfile } from '@/lib/dal';
import { localDate } from '@/lib/contacts';
import { createClient } from '@/lib/supabase/server';
import { signedUrls } from '@/lib/uploads';
import { ArchiveGrid } from './ArchiveGrid';

export const metadata: Metadata = { title: 'Estados' };

type S = { id: string; photo_path: string; night: string; caption: string; created_at: string; venue: { name: string } | null };

/** Estados de fiesta: los de hoy (tuyos y de la gente que puedes ver) y tu archivo de todas las noches. */
export default async function StatusesPage() {
  const me = await requireProfile('/estados');
  const supabase = await createClient();
  const today = localDate(me.timezone);
  const [mine, feed, venues, plan] = await Promise.all([
    supabase.from('statuses').select('id,photo_path,night,caption,created_at,venue:venues(name)').order('created_at', { ascending: false }).limit(400),
    supabase.rpc('status_feed'),
    supabase.from('venues').select('id,name').in('kind', ['disco', 'fiesta']).limit(2000),
    supabase.from('plans').select('venue_id').eq('night', today).maybeSingle(),
  ]);
  const missing = !!mine.error;
  const list = (mine.data ?? []) as unknown as S[];
  const urls = await signedUrls('statuses', list.map((s) => s.photo_path));

  // Agrupadas por noche: cada noche, sus fotos y dónde fue.
  const nights: { night: string; title: string; where: string[]; items: { id: string; url: string; caption: string; venue: string | null }[] }[] = [];
  for (const s of list) {
    const url = urls.get(s.photo_path);
    if (!url) continue;
    let g = nights.find((n) => n.night === s.night);
    if (!g) {
      const t = new Date(s.night + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: s.night.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric', timeZone: 'UTC' });
      g = { night: s.night, title: t[0].toUpperCase() + t.slice(1), where: [], items: [] };
      nights.push(g);
    }
    if (s.venue?.name && !g.where.includes(s.venue.name)) g.where.push(s.venue.name);
    g.items.push({ id: s.id, url, caption: s.caption, venue: s.venue?.name ?? null });
  }

  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <div className="ph">
        <div>
          <h1>Estados</h1>
          <p>Fotos de tus noches. Los demás las ven 24 horas; aquí se guardan todas.</p>
        </div>
      </div>
      {missing ? (
        <div className="empty"><h3>Los estados aún no están activos</h3><p>Falta un paso de configuración en la base de datos.</p></div>
      ) : (
        <>
          <StoryRow
            feed={(feed.data ?? []) as FeedItem[]}
            me={{ id: me.id, name: (me.display_name || me.handle).split(' ')[0], photo: me.photo_url }}
            venues={((venues.data ?? []) as { id: string; name: string }[])}
            defaultVenue={(plan.data as { venue_id?: string } | null)?.venue_id ?? null}
            title="Hoy"
          />
          <p className="sx-priv" style={{ marginTop: 4 }}>
            <Icon name="lock" size={12} /> Tu cuenta es <b>{me.salir_public !== false ? 'pública' : 'privada'}</b>: {me.salir_public !== false ? 'cualquiera en Vayro ve tus estados de hoy' : 'solo tu Liga y tus conexiones ven tus estados'}. <Link href="/ajustes#salir">Cambiar</Link>
          </p>
          <section className="arch">
            <h2>Tu archivo <small>{list.length} {list.length === 1 ? 'foto' : 'fotos'}</small></h2>
            {nights.length === 0 ? (
              <p className="plempty">Aún no has subido ningún estado. Cuando salgas, sube fotos de la noche: se quedan aquí, ordenadas por noche.</p>
            ) : (
              nights.map((n) => (
                <div key={n.night} className="arch-n">
                  <p className="grp">{n.title}{n.where.length > 0 && <span> · {n.where.join(', ')}</span>}</p>
                  <ArchiveGrid items={n.items} />
                </div>
              ))
            )}
          </section>
        </>
      )}
    </div>
  );
}
