import { describe, expect, it } from 'vitest';
import { activeView, asView, contactSnapshot, taglineFor, DEFAULT_VISIBILITY, localParts, manualViewChange, nextScheduledChange, scheduledView, toPublic, type ProfileRow } from '@/lib/profile';

const base = (over: Partial<ProfileRow> = {}): ProfileRow => ({
  id: 'u1', handle: 'alex', display_name: 'Alex García López', tagline: 'Hola', taglines: {}, game: [], city: 'Madrid', cover_color: '#2F45FF', photo_url: null, verified: false,
  social: { instagram: 'alex.g' }, about: 'Sobre mí', interests: ['Escalada'], icebreakers: ['¿Canción?'], seeking: 'Hacer amigos',
  pro: { company: 'Norte', role: 'Diseñador', what: 'Producto', services: ['UX'], web: 'norte.es', linkedin: 'alexg', email: 'a@norte.es' },
  projects: [{ title: 'P1' }], offers: ['Diseño'], seeks: ['Clientes'], contact: { whatsapp: '+34 600 000 000', email: 'alex@mail.com' },
  visibility: { social: { ...DEFAULT_VISIBILITY.social, contact: true, seeking: true }, business: { ...DEFAULT_VISIBILITY.business, contact: true } },
  default_view: 'night', schedule_on: true,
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
  it('lunes 19:00 (fin exclusivo) → defecto Night', () => expect(scheduledView(p, madrid('2026-12-28T19:00'))).toBe('night'));
  it('viernes 23:00 → Night', () => expect(scheduledView(p, madrid('2027-01-01T23:00'))).toBe('night'));
  it('sábado 03:00 cruza medianoche desde el viernes → Night', () => expect(scheduledView(p, madrid('2027-01-02T03:00'))).toBe('night'));
  it('domingo 03:00 (desde sábado) → Night', () => expect(scheduledView(p, madrid('2027-01-03T03:00'))).toBe('night'));
  it('lunes 03:00 → defecto', () => expect(scheduledView(base({ default_view: 'business' }), madrid('2027-01-04T03:00'))).toBe('business'));
  it('un "social" antiguo se lee como Night', () => expect(scheduledView(base({ schedule_on: false, default_view: 'social' as never }), madrid('2027-01-04T03:00'))).toBe('night'));
  it('sin programación usa el modo por defecto', () => expect(scheduledView(base({ schedule_on: false, default_view: 'business' }), madrid('2027-01-02T03:00'))).toBe('business'));
});

describe('cambio manual', () => {
  it('manda hasta el siguiente cambio programado', () => {
    const p = base();
    const now = madrid('2026-12-28T10:00'); // lunes, Business programado
    const ch = manualViewChange(p, 'night', now);
    expect(ch.view_override?.view).toBe('night');
    expect(new Date(ch.view_override!.until).toISOString()).toBe(madrid('2026-12-28T19:00').toISOString());
    expect(activeView({ ...p, ...ch }, madrid('2026-12-28T12:00'))).toBe('night');
    expect(activeView({ ...p, ...ch }, madrid('2026-12-28T19:30'))).toBe('night'); // ya sin override: defecto
  });
  it('elegir el modo ya programado elimina el override', () => {
    expect(manualViewChange(base(), 'business', madrid('2026-12-28T10:00')).view_override).toBeNull();
  });
  it('sin programación cambia el modo por defecto', () => {
    expect(manualViewChange(base({ schedule_on: false }), 'business')).toEqual({ default_view: 'business', view_override: null });
  });
  it('nextScheduledChange es null si nada cambia en 7 días', () => {
    expect(nextScheduledChange(base({ schedule: [] }))).toBeNull();
  });
});

describe('perfil público', () => {
  it('Night: nombre y ciudad, sin datos profesionales; contacto si está activado', () => {
    const pub = toPublic(base(), 'night');
    expect(pub.name).toBe('Alex García López');
    expect(pub.meta).toBe('Madrid');
    expect(pub.pro).toBeNull();
    expect(pub.projects).toEqual([]);
    expect(pub.contact.map((l) => l.kind)).toEqual(['whatsapp', 'email']);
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
  it('Night con contacto apagado no expone el WhatsApp', () => {
    const p = base({ visibility: DEFAULT_VISIBILITY });
    expect(JSON.stringify(toPublic(p, 'night'))).not.toContain('600 000 000');
  });
  it('la instantánea para la agenda solo copia lo visible', () => {
    const snap = contactSnapshot(toPublic(base({ visibility: DEFAULT_VISIBILITY }), 'night'));
    expect(snap).toEqual({ links: { instagram: 'alex.g' }, role: '', company: '', offers: [], seeks: [] });
  });
  it('cada modo tiene su frase; Business no hereda la antigua', () => {
    expect(taglineFor(base(), 'night')).toBe('Hola');
    expect(taglineFor(base(), 'business')).toBe('');
    const p = base({ taglines: { night: 'De noche', business: 'De día' } });
    expect(toPublic(p, 'night').tagline).toBe('De noche');
    expect(toPublic(p, 'business').tagline).toBe('De día');
    expect(taglineFor(base({ taglines: { night: '' } }), 'night')).toBe('');
  });
  it('el juego solo sale en Night y sin preguntas a medias', () => {
    const p = base({ game: [{ a: 'Playa', b: 'Montaña', pick: 0 }, { a: 'Café', b: 'Copa', pick: null }, { a: '', b: 'x', pick: 1 }] });
    expect(toPublic(p, 'night').game).toEqual([{ a: 'Playa', b: 'Montaña', pick: 0 }]);
    expect(toPublic(p, 'business').game).toEqual([]);
  });
  it('asView normaliza valores antiguos', () => {
    expect(asView('social')).toBe('night');
    expect(asView(null)).toBe('night');
    expect(asView('business')).toBe('business');
  });
});
