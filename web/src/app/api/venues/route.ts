import { NextResponse, type NextRequest } from 'next/server';
import { getUserId } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { mergeVenues, osmVenues } from '@/lib/venues';
import type { Venue } from '@/lib/geo';

/** Discotecas cerca de un punto: las de OpenStreetMap y las que ha marcado la gente en el mapa. */
export async function GET(req: NextRequest) {
  if (!(await getUserId())) return NextResponse.json({ error: 'auth' }, { status: 401 });
  const lat = Number(req.nextUrl.searchParams.get('lat'));
  const lng = Number(req.nextUrl.searchParams.get('lng'));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: 'coords' }, { status: 400 });
  }
  const d = 0.3; // ~30 km
  const supabase = await createClient();
  const [osm, own] = await Promise.all([
    osmVenues(lat, lng),
    supabase.from('venues').select('id,name,lat,lng').gte('lat', lat - d).lte('lat', lat + d).gte('lng', lng - d / Math.max(Math.cos((lat * Math.PI) / 180), 0.2)).lte('lng', lng + d / Math.max(Math.cos((lat * Math.PI) / 180), 0.2)).limit(300),
  ]);
  const venues = mergeVenues({ lat, lng }, (own.data ?? []) as Venue[], osm).slice(0, 250);
  return NextResponse.json({ venues }, { headers: { 'Cache-Control': 'private, max-age=600' } });
}
