import { describe, expect, it } from 'vitest';
import { dayDiff, localDate, matchesQuery, parseLink, relativeDay, type ContactRow } from '@/lib/contacts';
import { handleProblem, normalizeHandle } from '@/lib/handle';
import { safeNext } from '@/lib/next-path';
import { partyNights, pickParty } from '@/lib/plans';
import { ipHash, signTapToken, verifyTapToken } from '@/lib/tokens';
import { vcardFromContact, vcardFromPublic } from '@/lib/vcard';
import { DEFAULT_VISIBILITY, toPublic, type ProfileRow } from '@/lib/profile';

process.env.TAP_SECRET = 'x'.repeat(40);

const contact = (o: Partial<ContactRow> = {}): ContactRow => ({
  id: 'c1', owner_id: 'u1', linked_profile_id: null, name: 'Marcos Ibáñez', links: { instagram: 'marcos.ib', email: 'm@p.es' }, role: 'CEO', company: 'Pagora',
  offers: [], seeks: [], category: 'Business', status: 'seguimiento', met_on: '2026-12-24', place: 'Coworking, Chamberí', event: 'Startup Night',
  tags: ['fintech'], note: 'Busca diseñador; enviar "portfolio"', reminder_on: '2026-12-30', reminder_text: 'Enviar portfolio', reminder_done: false,
  source: 'nfc', card: null, mode: 'night', created_at: '', updated_at: '', ...o,
});

describe('handle', () => {
  it('normaliza y valida', () => {
    expect(normalizeHandle(' @Alex.G ')).toBe('alex.g');
    expect(handleProblem('al')).toMatch(/3 a 24/);
    expect(handleProblem('admin')).toMatch(/reservado/);
    expect(handleProblem('alex_99')).toBeNull();
    expect(handleProblem('Alex')).not.toBeNull();
  });
});

describe('safeNext', () => {
  it('solo rutas internas', () => {
    expect(safeNext('/@alex')).toBe('/@alex');
    expect(safeNext('//evil.com')).toBe('/salir');
    expect(safeNext('https://evil.com')).toBe('/salir');
    expect(safeNext('/\\evil.com')).toBe('/salir');
    expect(safeNext(undefined)).toBe('/salir');
  });
});

describe('tokens de toque', () => {
  it('válido 2 h, ligado al perfil', () => {
    const now = Date.now();
    const t = signTapToken('p1', now);
    expect(verifyTapToken('p1', t, now + 60_000)).toBe(true);
    expect(verifyTapToken('p2', t, now)).toBe(false);
    expect(verifyTapToken('p1', t, now + 2 * 3600_000 + 1)).toBe(false);
    expect(verifyTapToken('p1', t.slice(0, -1) + 'A', now)).toBe(false);
    expect(verifyTapToken('p1', '', now)).toBe(false);
  });
  it('la huella de IP es estable y no contiene la IP', () => {
    expect(ipHash('1.2.3.4')).toBe(ipHash('1.2.3.4'));
    expect(ipHash('1.2.3.4')).not.toContain('1.2.3.4');
  });
});

describe('agenda', () => {
  it('busca sin acentos en nota, lugar y evento', () => {
    expect(matchesQuery(contact(), 'chamberi')).toBe(true);
    expect(matchesQuery(contact(), 'DISEÑADOR')).toBe(true);
    expect(matchesQuery(contact(), 'startup night')).toBe(true);
    expect(matchesQuery(contact(), 'barcelona')).toBe(false);
  });
  it('reconoce enlaces pegados', () => {
    expect(parseLink('https://www.instagram.com/lucia.ortg/', 'tap.example')?.links).toEqual({ instagram: 'lucia.ortg' });
    expect(parseLink('linkedin.com/in/ana-b', 'tap.example')?.links).toEqual({ linkedin: 'ana-b' });
    expect(parseLink('https://tap.example/@Marcos', 'tap.example')).toEqual({ links: { tap: 'marcos' }, tapHandle: 'marcos' });
    expect(parseLink('@carla.mnz', 'tap.example')?.links).toEqual({ instagram: 'carla.mnz' });
    expect(parseLink('estudio.es/web', 'tap.example')?.links).toEqual({ web: 'estudio.es/web' });
    expect(parseLink('esto no es un enlace', 'tap.example')).toBeNull();
  });
  it('fechas relativas', () => {
    expect(dayDiff('2026-12-24', '2026-12-29')).toBe(-5);
    expect(relativeDay('2026-12-28', '2026-12-29')).toBe('ayer');
    expect(relativeDay('2026-12-30', '2026-12-29')).toBe('mañana');
    expect(localDate('Europe/Madrid', 0, new Date('2026-12-29T23:30:00Z'))).toBe('2026-12-30');
  });
});

describe('vCard', () => {
  it('desde contacto escapa ; y ,', () => {
    const v = vcardFromContact(contact(), 'https://tap.example');
    expect(v).toContain('FN:Marcos Ibáñez');
    expect(v).toContain('N:Ibáñez;Marcos;;;');
    expect(v.replace(/\r\n /g, '')).toContain('NOTE:Conocido en Coworking\\, Chamberí · Startup Night · Busca diseñador\\; enviar "portfolio"');
    expect(v.endsWith('END:VCARD\r\n')).toBe(true);
  });
  it('desde perfil público no incluye lo oculto', () => {
    const row = {
      id: 'u', handle: 'alex', display_name: 'Alex García', tagline: '', taglines: {}, game: [], city: '', cover_color: '#000000', photo_url: null, verified: false,
      social: { instagram: 'alex' }, about: '', interests: [], icebreakers: [], seeking: '', pro: { company: 'Norte', email: 'a@n.es' }, projects: [], offers: [], seeks: [],
      contact: { whatsapp: '+34 600' }, visibility: DEFAULT_VISIBILITY, default_view: 'night', schedule_on: false, schedule: [], view_override: null,
      timezone: 'Europe/Madrid', request_policy: 'anyone', visit_counter: true, categories: [], paused: false,
    } as ProfileRow;
    const social = vcardFromPublic(toPublic(row, 'night'), 'https://tap.example/@alex');
    expect(social).not.toContain('Norte');
    expect(social).not.toContain('+34 600');
    expect(social).toContain('instagram.com/alex');
    const biz = vcardFromPublic(toPublic(row, 'business'), 'https://tap.example/@alex');
    expect(biz).toContain('ORG:Norte');
    expect(biz).toContain('EMAIL;TYPE=INTERNET:a@n.es');
  });
});

describe('partyNights', () => {
  it('da jueves, viernes y sábado de esta semana, sin mezclar semanas', () => {
    expect(partyNights('2027-01-04')).toEqual(['2027-01-07', '2027-01-08', '2027-01-09']); // lunes
    expect(partyNights('2027-01-09')).toEqual(['2027-01-07', '2027-01-08', '2027-01-09']); // sábado
    expect(partyNights('2027-01-10')).toEqual(['2027-01-07', '2027-01-08', '2027-01-09']); // domingo
    expect(partyNights('2027-01-11')).toEqual(['2027-01-14', '2027-01-15', '2027-01-16']); // lunes siguiente
  });
  it('abre hoy si es de fiesta, si no la próxima, y el domingo la de ayer', () => {
    expect(pickParty('2027-01-05')).toBe('2027-01-07');
    expect(pickParty('2027-01-08')).toBe('2027-01-08');
    expect(pickParty('2027-01-10')).toBe('2027-01-09');
  });
});
