import { NextResponse, type NextRequest } from 'next/server';
import { getUserId } from '@/lib/dal';
import { searchPlaces } from '@/lib/places';

// Autocompletado de sitios de Las Palmas para Salir. Solo para quien ha iniciado sesión.
export async function GET(req: NextRequest) {
  if (!(await getUserId())) return NextResponse.json({ places: [] }, { status: 401 });
  const q = req.nextUrl.searchParams.get('q') ?? '';
  try {
    const places = await searchPlaces(q);
    return NextResponse.json({ places }, { headers: { 'Cache-Control': 'private, max-age=300' } });
  } catch {
    return NextResponse.json({ places: [] });
  }
}
