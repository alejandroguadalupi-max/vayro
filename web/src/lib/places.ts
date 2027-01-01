import 'server-only';

// Buscador de sitios "tipo Maps" para Salir: cualquier sitio con nombre de Las Palmas
// (discotecas, bares, playas, terrazas…), sacado de OpenStreetMap a través de Photon.
// Lo pide siempre el servidor: el navegador de la gente no habla con terceros.

/** Las Palmas de Gran Canaria (y un poco de margen). */
export const LPA_BBOX = { minLng: -15.5, minLat: 28.03, maxLng: -15.37, maxLat: 28.19 };

export type Place = { id: string; name: string; lat: number; lng: number; addr: string; kind: 'disco' | 'bar' | 'pub' | 'fiesta'; what: string };

type Feature = {
  properties: {
    osm_type?: string; osm_id?: number; osm_key?: string; osm_value?: string; name?: string;
    street?: string; housenumber?: string; district?: string; locality?: string; city?: string;
  };
  geometry: { coordinates: [number, number] };
};

const WHAT: Record<string, string> = {
  nightclub: 'Discoteca', bar: 'Bar', pub: 'Pub', biergarten: 'Terraza', cafe: 'Cafetería', restaurant: 'Restaurante',
  fast_food: 'Comida rápida', beach: 'Playa', events_venue: 'Sala de eventos', music_venue: 'Sala de conciertos',
  theatre: 'Teatro', cinema: 'Cine', hotel: 'Hotel', park: 'Parque', marina: 'Puerto deportivo', stadium: 'Estadio',
  arts_centre: 'Centro cultural', casino: 'Casino', karaoke_box: 'Karaoke', square: 'Plaza', mall: 'Centro comercial',
};
const SKIP_KEYS = new Set(['highway', 'boundary', 'railway', 'power', 'public_transport', 'landuse', 'waterway']);
const NIGHT = new Set(['nightclub', 'bar', 'pub', 'biergarten', 'events_venue', 'music_venue', 'karaoke_box', 'casino']);

const inLpa = (lat: number, lng: number) =>
  lat >= LPA_BBOX.minLat && lat <= LPA_BBOX.maxLat && lng >= LPA_BBOX.minLng && lng <= LPA_BBOX.maxLng;

function toPlace(f: Feature): Place | null {
  const p = f.properties;
  const [lng, lat] = f.geometry?.coordinates ?? [];
  const t = (p.osm_type ?? '').toLowerCase();
  if (!p.name || !p.osm_id || !['n', 'w', 'r'].includes(t) || SKIP_KEYS.has(p.osm_key ?? '')) return null;
  if (typeof lat !== 'number' || typeof lng !== 'number' || !inLpa(lat, lng)) return null;
  const name = p.name.trim().slice(0, 80);
  if (name.length < 2) return null;
  const v = p.osm_value ?? '';
  const street = p.street ? `${p.street}${p.housenumber ? `, ${p.housenumber}` : ''}` : '';
  const addr = [street, p.district || p.locality].filter(Boolean).join(' · ') || 'Las Palmas de Gran Canaria';
  const kind = v === 'nightclub' ? 'disco' : v === 'bar' ? 'bar' : v === 'pub' ? 'pub' : 'fiesta';
  return { id: `osm:${t}${p.osm_id}`, name, lat, lng, addr, kind, what: WHAT[v] ?? '' };
}

/** Sitios de Las Palmas que encajan con lo escrito. Lo de noche, primero. */
export async function searchPlaces(q: string, limit = 8): Promise<Place[]> {
  const s = q.trim().slice(0, 60);
  if (s.length < 2) return [];
  const u = new URL('https://photon.komoot.io/api/');
  u.searchParams.set('q', s);
  u.searchParams.set('limit', '15');
  u.searchParams.set('bbox', `${LPA_BBOX.minLng},${LPA_BBOX.minLat},${LPA_BBOX.maxLng},${LPA_BBOX.maxLat}`);
  u.searchParams.set('lat', '28.128');
  u.searchParams.set('lon', '-15.435');
  u.searchParams.append('osm_tag', '!highway');
  u.searchParams.append('osm_tag', '!boundary');
  const res = await fetch(u, {
    headers: { 'User-Agent': 'vayro-app/1.0', Accept: 'application/json' },
    signal: AbortSignal.timeout(4000),
    next: { revalidate: 86400 },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { features?: Feature[] };
  const seen = new Set<string>();
  const out: (Place & { night: boolean; i: number })[] = [];
  (data.features ?? []).forEach((f, i) => {
    const pl = toPlace(f);
    if (!pl || seen.has(pl.id)) return;
    seen.add(pl.id);
    out.push({ ...pl, night: NIGHT.has(f.properties.osm_value ?? ''), i });
  });
  return out
    .sort((a, b) => Number(b.night) - Number(a.night) || a.i - b.i)
    .slice(0, limit)
    .map((p): Place => ({ id: p.id, name: p.name, lat: p.lat, lng: p.lng, addr: p.addr, kind: p.kind, what: p.what }));
}

/** Comprueba en OpenStreetMap que un sitio existe (y dónde está) antes de darlo de alta. */
export async function verifyPlace(id: string, name: string): Promise<Place | null> {
  if (!/^osm:[nwr][0-9]{1,15}$/.test(id)) return null;
  const found = await searchPlaces(name, 15).catch(() => [] as Place[]);
  return found.find((p) => p.id === id) ?? null;
}
