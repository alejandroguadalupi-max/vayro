import { describe, expect, it } from 'vitest';
import { activeView, contactSnapshot, DEFAULT_VISIBILITY, localParts, manualViewChange, nextScheduledChange, scheduledView, toPublic, type ProfileRow } from '@/lib/profile';

const base = (over: Partial<ProfileRow> = {}): ProfileRow => ({
  id: 'u1', handle: 'alex', display_name: 'Alex García López', tagline: 'Hola', city: 'Madrid', cover_color: '#2F45FF', photo_url: null, verified: false,
  social: { instagram: 'alex.g' }, about: 'Sobre mí', interests: ['Escalada'], icebreakers: ['¿Canción?'], seeking: 'Hacer amigos',
  pro: { company: 'Norte', role: 'Diseñador', what: 'Producto', services: ['UX'], web: 'norte.es', linkedin: 'alexg', email: 'a@norte.es' },
  projects: [{ title: 'P1' }], offers: ['Diseño'], seeks: ['Clientes'], contact: { whatsapp: '+34 600 000 000', email: 'alex@mail.com' },
  visibility: { social: { ...DEFAULT_VISIBILITY.social, contact: true, seeking: true }, business: { ...DEFAULT_VISIBILITY.business, contact: true } },
  default_view: 'social', schedule_on: true,
  schedule: [
    { id: 'r1', view: 'business', days: [1, 2, 3, 4, 5], from: '09:00', to: '19:00' },
    { id: 'r2', view: 'night', days: [5, 6], from: '22:00', to: '05:00' },
  ],
  view_override: null, timezone: 'Europe/Madrid', request_policy: 'aftertap', visit_counter: true, categories: ['Social'], paused: false,
  ...over,
});

// Madrid en invierno = UTC+1
const madrid = (iso: string) => new Date(iso + '+01:00');

describe('localParts', () => {
  it('convierte a la zona horaria del dueño', () => {
    expect(localParts(new Date('2026-12-28T23:30:00Z'), 'Europe/Madrid')).toEqual({ dow: 2, minutes: 30 }); // martes 00:30
  });
});

describe('modo programado', () => {
  const p = base();
  it('lunes 10:00 → Business', () => expect(scheduledView(p, madrid('2026-12-28T10:00'))).toBe('business'));
  it('lunes 19:00 (fin exclusivo) → defecto Social', () => expect(scheduledView(p, madrid('2026-12-28T19:00'))).toBe('social'));
  it('viernes 23:00 → Night', () => expect(scheduledView(p, madrid('2027-01-01T23:00'))).toBe('night'));
  it('sábado 03:00 cruza medianoche desde el viernes → Night', () => expect(scheduledView(p, madrid('2027-01-02T03:00'))).toBe('night'));
  it('domingo 03:00 (desde sábado) → Night', () => expect(scheduledView(p, madrid('2027-01-03T03:00'))).toBe('night'));
  it('lunes 03:00 (domingo no tiene Night) → Social', () => expect(scheduledView(p, madrid('2027-01-04T03:00'))).toBe('social'));
  it('sin programación usa el modo por defecto', () => expect(scheduledView(base({ schedule_on: false, default_view: 'business' }), madrid('2027-01-02T03:00'))).toBe('business'));
});

describe('cambio manual', () => {
  it('manda hasta el siguiente cambio programado', () => {
    const p = base();
    const now = madrid('2026-12-28T10:00'); // lunes, Business programado
    const ch = manualViewChange(p, 'social', now);
    expect(ch.view_override?.view).toBe('social');
    expect(new Date(ch.view_override!.until).toISOString()).toBe(madrid('2026-12-28T19:00').toISOString());
    expect(activeView({ ...p, ...ch }, madrid('2026-12-28T12:00'))).toBe('social');
    expect(activeView({ ...p, ...ch }, madrid('2026-12-28T19:30'))).toBe('social'); // ya sin override: defecto
  });
  it('elegir el modo ya programado elimina el override', () => {
    expect(manualViewChange(base(), 'business', madrid('2026-12-28T10:00')).view_override).toBeNull();
  });
  it('sin programación cambia el modo por defecto', () => {
    expect(manualViewChange(base({ schedule_on: false }), 'night')).toEqual({ default_view: 'night', view_override: null });
  });
  it('nextScheduledChange es null si nada cambia en 7 días', () => {
    expect(nextScheduledChange(base({ schedule: [] }))).toBeNull();
  });
});

describe('perfil público', () => {
  it('Night: solo nombre de pila, sin ciudad, sin pro ni contacto', () => {
    const pub = toPublic(base(), 'night');
    expect(pub.name).toBe('Alex');
    expect(pub.meta).toBe('');
    expect(pub.pro).toBeNull();
    expect(pub.contact).toEqual([]);
    expect(pub.opps).toBeNull();
    expect(pub.social[0].href).toBe('https://instagram.com/alex.g');
    expect(pub.seeking).toBe('Hacer amigos');
  });
  it('Business: pro y contacto visibles, redes ocultas', () => {
    const pub = toPublic(base(), 'business');
    expect(pub.name).toBe('Alex García López');
    expect(pub.meta).toBe('Diseñador · Norte');
    expect(pub.social).toEqual([]);
    expect(pub.pro?.links.map((l) => l.href)).toEqual(['https://norte.es', 'https://www.linkedin.com/in/alexg', 'mailto:a@norte.es']);
    expect(pub.contact.map((l) => l.href)).toContain('https://wa.me/34600000000');
  });
  it('Social con contacto apagado no expone el WhatsApp', () => {
    const p = base({ visibility: DEFAULT_VISIBILITY });
    expect(JSON.stringify(toPublic(p, 'social'))).not.toContain('600 000 000');
  });
  it('la instantánea para la agenda solo copia lo visible', () => {
    const snap = contactSnapshot(toPublic(base(), 'night'));
    expect(snap).toEqual({ links: { instagram: 'alex.g' }, role: '', company: '', offers: [], seeks: [] });
  });
});
