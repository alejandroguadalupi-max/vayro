// Utilidades de ubicación sin dependencias de servidor (las usan el navegador y el servidor).

export type Venue = { id: string; name: string; lat: number; lng: number };
export type Place = { lat: number; lng: number; label: string };

/** Distancia en km entre dos puntos (fórmula del haversine). */
export function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export const fmtKm = (km: number) => (km < 1 ? `${Math.max(100, Math.round(km * 10) * 100)} m` : `${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`);

/** Para agrupar y buscar sin tildes ni mayúsculas. */
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();

export const RADII = [5, 10, 25, 50] as const;

/** Ciudades para quien no quiere compartir su ubicación. */
export const CITIES: Place[] = [
  { label: 'Madrid', lat: 40.4168, lng: -3.7038 },
  { label: 'Barcelona', lat: 41.3874, lng: 2.1686 },
  { label: 'Valencia', lat: 39.4699, lng: -0.3763 },
  { label: 'Sevilla', lat: 37.3891, lng: -5.9845 },
  { label: 'Málaga', lat: 36.7213, lng: -4.4214 },
  { label: 'Marbella', lat: 36.5101, lng: -4.8825 },
  { label: 'Bilbao', lat: 43.263, lng: -2.935 },
  { label: 'San Sebastián', lat: 43.3183, lng: -1.9812 },
  { label: 'Zaragoza', lat: 41.6488, lng: -0.8891 },
  { label: 'Murcia', lat: 37.9922, lng: -1.1307 },
  { label: 'Alicante', lat: 38.3452, lng: -0.481 },
  { label: 'Benidorm', lat: 38.5411, lng: -0.1225 },
  { label: 'Palma', lat: 39.5696, lng: 2.6502 },
  { label: 'Ibiza', lat: 38.9067, lng: 1.4206 },
  { label: 'Granada', lat: 37.1773, lng: -3.5986 },
  { label: 'Córdoba', lat: 37.8882, lng: -4.7794 },
  { label: 'Cádiz', lat: 36.5271, lng: -6.2886 },
  { label: 'Salamanca', lat: 40.9701, lng: -5.6635 },
  { label: 'Valladolid', lat: 41.6523, lng: -4.7245 },
  { label: 'Santander', lat: 43.4623, lng: -3.81 },
  { label: 'Oviedo', lat: 43.3603, lng: -5.8448 },
  { label: 'Gijón', lat: 43.5322, lng: -5.6611 },
  { label: 'A Coruña', lat: 43.3623, lng: -8.4115 },
  { label: 'Vigo', lat: 42.2406, lng: -8.7207 },
  { label: 'Santiago', lat: 42.8782, lng: -8.5448 },
  { label: 'Pamplona', lat: 42.8125, lng: -1.6458 },
  { label: 'Logroño', lat: 42.4627, lng: -2.4449 },
  { label: 'Castellón', lat: 39.9864, lng: -0.0513 },
  { label: 'Tarragona', lat: 41.1189, lng: 1.2445 },
  { label: 'Girona', lat: 41.9794, lng: 2.8214 },
  { label: 'Las Palmas', lat: 28.1235, lng: -15.4363 },
  { label: 'Tenerife', lat: 28.4636, lng: -16.2518 },
];
