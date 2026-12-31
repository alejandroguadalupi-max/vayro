import { describe, expect, it } from 'vitest';
import { classifyScan } from '@/lib/scan';
import { fold, parseVcard, vcardFromPublic } from '@/lib/vcard';
import { contactSnapshot, DEFAULT_VISIBILITY, toPublic, type ProfileRow } from '@/lib/profile';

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
