// Gran Canaria: la única isla (por ahora). Zonas de fiesta y límites del mapa.
import type { Venue } from './geo';
import seed from '@/data/gc-venues.json';

export const GC_CENTER = { lat: 27.955, lng: -15.59 };
export const GC_BOUNDS: [[number, number], [number, number]] = [[27.70, -15.88], [28.20, -15.33]];

export type ZoneId = 'todo' | 'lpa' | 'sur' | 'mogan' | 'norte' | 'este';
export const ZONES: { id: ZoneId; label: string; center: [number, number]; zoom: number }[] = [
  { id: 'todo', label: 'Toda la isla', center: [27.955, -15.59], zoom: 10 },
  { id: 'lpa', label: 'Las Palmas', center: [28.128, -15.435], zoom: 13 },
  { id: 'sur', label: 'Playa del Inglés', center: [27.758, -15.58], zoom: 14 },
  { id: 'mogan', label: 'Puerto Rico · Mogán', center: [27.79, -15.71], zoom: 13 },
  { id: 'norte', label: 'Norte', center: [28.12, -15.6], zoom: 11 },
  { id: 'este', label: 'Telde · Este', center: [27.93, -15.43], zoom: 11 },
];

/** Zona de fiesta de un punto de la isla. */
export function zoneOf(lat: number, lng: number): Exclude<ZoneId, 'todo'> {
  if (lat > 28.04 && lng > -15.48) return 'lpa';
  if (lat > 28.0) return 'norte';
  if (lat < 27.84 && lng > -15.65) return 'sur';
  if (lng <= -15.65) return 'mogan';
  return 'este';
}

export const zoneLabel = (id: ZoneId) => ZONES.find((z) => z.id === id)?.label ?? '';

export function inGC(lat: number, lng: number): boolean {
  return lat >= GC_BOUNDS[0][0] && lat <= GC_BOUNDS[1][0] && lng >= GC_BOUNDS[0][1] && lng <= GC_BOUNDS[1][1];
}

/** Discotecas de partida (OpenStreetMap). En la base de datos están las mismas más las que añade la gente. */
export const GC_SEED: Venue[] = seed as Venue[];

/** "Cómo llegar" en Google Maps (abre la app del móvil si la tiene). */
export const directions = (v: { lat: number; lng: number }) => `https://www.google.com/maps/dir/?api=1&destination=${v.lat},${v.lng}`;

/** Vayro empieza solo en Las Palmas de Gran Canaria (centro y radio para "quién va"). */
export const LPA_CENTER = { lat: 28.115, lng: -15.44 };
export const LPA_KM = 15;
