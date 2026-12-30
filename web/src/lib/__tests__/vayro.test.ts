import { describe, expect, it } from 'vitest';
import { heat, monthGrid, monthLabel, shiftMonth, streak } from '@/lib/calendar';
import { periodStart, withPlaces, type RankRow } from '@/lib/league';
import { classifyScan } from '@/lib/scan';
import { fold, parseVcard, vcardFromPublic } from '@/lib/vcard';
import { contactSnapshot, DEFAULT_VISIBILITY, meetMode, toPublic, type ProfileRow } from '@/lib/profile';

const HOSTS = ['vayro-kappa.vercel.app'];

describe('escanear QR', () => {
  it('reconoce los QR de Vayro y abre el formulario de guardar', () => {
    expect(classifyScan('https://vayro-kappa.vercel.app/q/lucia.m', HOSTS)).toEqual({ kind: 'vayro', path: '/q/lucia.m?guardar=1' });
    expect(classifyScan('https://vayro-kappa.vercel.app/@Lucia.M', HOSTS)).toEqual({ kind: 'vayro', path: '/q/lucia.m?guardar=1' });
    expect(classifyScan('https://vayro-kappa.vercel.app/c/4h9jd2', HOSTS)).toEqual({ kind: 'vayro', path: '/c/4H9JD2?guardar=1' });
  });
  it('no confunde otros dominios ni rutas', () => {
    expect(classifyScan('https://evil.example/q/lucia', HOSTS).kind).toBe('url');
    expect(classifyScan('https://vayro-kappa.vercel.app/panel', HOSTS).kind).toBe('url');
    expect(classifyScan('hola qué tal', HOSTS).kind).toBe('text');
  });
  it('lee un QR de contacto (vCard)', () => {
    const r = classifyScan('BEGIN:VCARD\nVERSION:3.0\nN:Pérez;Ana;;;\nFN:Ana Pérez\nTEL;TYPE=CELL:+34 611 22 33 44\nEMAIL:ana@x.es\nEND:VCARD', HOSTS);
    expect(r).toEqual({ kind: 'vcard', name: 'Ana Pérez', phone: '+34 611 22 33 44', email: 'ana@x.es' });
    expect(parseVcard('BEGIN:VCARD\nN:Ruiz;Leo;;;\nEND:VCARD')?.name).toBe('Leo Ruiz');
  });
});

describe('calendario', () => {
  it('cubre el mes en semanas de lunes a domingo', () => {
    const g = monthGrid('2026-12');
    expect(g[0][0].date).toBe('2026-11-30');
    expect(g.flat().filter((c) => c.inMonth)).toHaveLength(31);
    expect(g.every((w) => w.length === 7)).toBe(true);
  });
  it('mueve meses y pone nombre', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(monthLabel('2026-12')).toMatch(/^Diciembre/);
  });
  it('intensidad y racha', () => {
    expect([0, 1, 2, 4, 9].map(heat)).toEqual([0, 1, 2, 3, 4]);
    expect(streak(new Set(['2026-12-28', '2026-12-29', '2026-12-30']), '2026-12-30')).toBe(3);
    expect(streak(new Set(['2026-12-28', '2026-12-29']), '2026-12-30')).toBe(2);
    expect(streak(new Set(['2026-12-27']), '2026-12-30')).toBe(0);
  });
});

describe('liga', () => {
  it('periodos', () => {
    expect(periodStart('semana', '2026-12-30')).toBe('2026-12-28');
    expect(periodStart('mes', '2026-12-30')).toBe('2026-12-01');
  });
  it('empates comparten puesto', () => {
    const r = (id: string, points: number, nights: number): RankRow => ({ profile_id: id, handle: id, display_name: id, photo_url: null, points, nights });
    expect(withPlaces([r('a', 5, 2), r('b', 5, 2), r('c', 3, 1)]).map((x) => x.place)).toEqual([1, 1, 3]);
  });
  it('un encuentro cuenta como Night si cualquiera de los dos estaba en Night', () => {
    expect(meetMode('business', 'night')).toBe('night');
    expect(meetMode('night', 'business')).toBe('night');
    expect(meetMode('business', 'business')).toBe('business');
  });
});

describe('teléfono y vCard', () => {
  const row = {
    id: 'u', handle: 'alex', display_name: 'Alex García', tagline: '', taglines: {}, game: [], city: '', cover_color: '#000000', photo_url: null, verified: false,
    social: {}, about: '', interests: [], icebreakers: [], seeking: '', pro: {}, projects: [], offers: [], seeks: [],
    contact: { phone: '+34 600 111 222', whatsapp: '+34 600 111 222' }, visibility: { ...DEFAULT_VISIBILITY, social: { ...DEFAULT_VISIBILITY.social, contact: true } },
    default_view: 'night', schedule_on: false, schedule: [], view_override: null, timezone: 'Europe/Madrid', request_policy: 'anyone', visit_counter: true, categories: [], paused: false,
  } as ProfileRow;
  it('el teléfono visible entra una sola vez en la vCard', () => {
    const v = vcardFromPublic(toPublic(row, 'night'), 'https://x.es/@alex');
    expect(v.match(/TEL;TYPE=CELL/g)).toHaveLength(1);
  });
  it('si el contacto está apagado en un modo, el teléfono no sale', () => {
    expect(vcardFromPublic(toPublic(row, 'business'), 'https://x.es/@alex')).not.toContain('600');
  });
  it('el teléfono se copia a la agenda de quien guarda la tarjeta', () => {
    expect(contactSnapshot(toPublic(row, 'night')).links.phone).toBe('+34 600 111 222');
  });
  it('parte las líneas largas (fotos)', () => {
    const v = vcardFromPublic(toPublic(row, 'night'), 'https://x.es/@alex', { base64: 'A'.repeat(300), type: 'JPEG' });
    expect(v.split('\r\n').every((l) => l.length <= 75)).toBe(true);
    expect(fold('x'.repeat(80))).toBe('x'.repeat(75) + '\r\n ' + 'x'.repeat(5));
  });
});
