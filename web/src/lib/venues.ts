import 'server-only';
import { SITE_URL } from '@/lib/env';
import { kmBetween, type Venue } from '@/lib/geo';

const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
export const OSM_RADIUS_M = 25000;

type El = { type: 'node' | 'way' | 'relation'; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

/**
 * Discotecas de OpenStreetMap alrededor de un punto. El punto se redondea a una rejilla
 * de ~2 km para que la caché (un día) la compartan todos los que están cerca, y para
 * no mandar a nadie la ubicación exacta de nadie.
 */
export async function osmVenues(lat: number, lng: number): Promise<Venue[]> {
  const la = (Math.round(lat * 50) / 50).toFixed(2);
  const ln = (Math.round(lng * 50) / 50).toFixed(2);
  const around = `(around:${OSM_RADIUS_M},${la},${ln})`;
  const q = `[out:json][timeout:20];(nwr["amenity"="nightclub"]${around};nwr["club"="nightclub"]${around};);out center tags 300;`;
  for (const base of MIRRORS) {
    try {
      const r = await fetch(`${base}?data=${encodeURIComponent(q)}`, {
        headers: { 'User-Agent': `Vayro/1.0 (+${SITE_URL})`, Accept: 'application/json' },
        next: { revalidate: 86400 },
        signal: AbortSignal.timeout(12000),
      });
      if (!r.ok) continue;
      const j = (await r.json()) as { elements?: El[] };
      const out: Venue[] = [];
      for (const e of j.elements ?? []) {
        const name = (e.tags?.name ?? '').trim();
        const p = e.center ? { lat: e.center.lat, lng: e.center.lon } : e.lat != null && e.lon != null ? { lat: e.lat, lng: e.lon } : null;
        if (!name || name.length < 2 || !p) continue;
        out.push({ id: `osm:${e.type[0]}${e.id}`, name: name.slice(0, 80), lat: p.lat, lng: p.lng });
      }
      return out;
    } catch {
      // probamos el siguiente espejo
    }
  }
  return [];
}

/** Junta listas quitando repetidos por id y ordena por cercanía. */
export function mergeVenues(center: { lat: number; lng: number }, ...lists: Venue[][]): (Venue & { km: number })[] {
  const m = new Map<string, Venue>();
  for (const l of lists) for (const v of l) if (!m.has(v.id)) m.set(v.id, v);
  return [...m.values()].map((v) => ({ ...v, km: kmBetween(center, v) })).sort((a, b) => a.km - b.km);
}
