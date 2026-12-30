// Tipos y utilidades de la agenda (sin dependencias de servidor).
import { asView, type PublicLink, type PublicProfile, type View } from './profile';

export const STATUSES = ['nuevo', 'hablando', 'seguimiento', 'hecho'] as const;
export type ContactStatus = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<ContactStatus, string> = { nuevo: 'Nuevo', hablando: 'Hablando', seguimiento: 'Seguimiento', hecho: 'Hecho' };

export type ContactLinks = { instagram?: string; linkedin?: string; email?: string; whatsapp?: string; phone?: string; web?: string; tap?: string };

export type ContactRow = {
  id: string;
  owner_id: string;
  linked_profile_id: string | null;
  name: string;
  links: ContactLinks;
  role: string;
  company: string;
  offers: string[];
  seeks: string[];
  category: string;
  status: ContactStatus;
  met_on: string;
  place: string;
  event: string;
  tags: string[];
  note: string;
  reminder_on: string | null;
  reminder_text: string;
  reminder_done: boolean;
  source: 'nfc' | 'qr' | 'link' | 'manual' | 'exchange';
  /** La tarjeta tal como la viste al guardarla (solo lo que su modo mostraba). */
  card: PublicProfile | null;
  mode: View;
  created_at: string;
  updated_at: string;
};

export const SOURCE_LABEL: Record<ContactRow['source'], string> = {
  nfc: 'Toque a su funda', qr: 'QR escaneado', link: 'Enlace', manual: 'Añadido a mano', exchange: 'Te envió su perfil',
};

export const normText = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function matchesQuery(c: ContactRow, q: string): boolean {
  const n = normText(q.trim());
  if (!n) return true;
  return normText([c.name, c.note, c.place, c.event, c.tags.join(' '), c.company, c.role, c.category].join(' ')).includes(n);
}

/** Reconoce un enlace pegado: Instagram, LinkedIn, perfil Vayro o web. */
export function parseLink(raw: string, siteHost: string): { links: ContactLinks; tapHandle: string | null } | null {
  const v = raw.trim();
  if (!v) return { links: {}, tapHandle: null };
  const u = v.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '');
  const host = siteHost.replace(/^www\./, '').toLowerCase();
  let m: RegExpMatchArray | null;
  if ((m = u.match(/^instagram\.com\/([\w.]{1,30})/i))) return { links: { instagram: m[1] }, tapHandle: null };
  if ((m = u.match(/^linkedin\.com\/in\/([\w-]{1,100})/i))) return { links: { linkedin: m[1] }, tapHandle: null };
  if ((m = u.match(new RegExp(`^${host.replace(/\./g, '\\.')}/@([a-z0-9._]{3,24})$`, 'i')))) return { links: { tap: m[1].toLowerCase() }, tapHandle: m[1].toLowerCase() };
  if ((m = u.match(/^@([\w.]{1,30})$/))) return { links: { instagram: m[1] }, tapHandle: null };
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(u)) return { links: { web: u }, tapHandle: null };
  return null;
}

const csvq = (s: unknown) => `"${String(s ?? '').replace(/"/g, '""')}"`;

export function contactsToCSV(list: ContactRow[], siteUrl: string): string {
  const head = ['Nombre', 'Categoría', 'Estado', 'Fecha', 'Lugar', 'Evento', 'Etiquetas', 'Nota', 'Recordatorio', 'Instagram', 'LinkedIn', 'Email', 'Teléfono', 'Web', 'Perfil Vayro'];
  const rows = list.map((c) =>
    [c.name, c.category, STATUS_LABEL[c.status], c.met_on, c.place, c.event, c.tags.join(' | '), c.note,
      c.reminder_on && !c.reminder_done ? `${c.reminder_on} ${c.reminder_text}` : '',
      c.links.instagram, c.links.linkedin, c.links.email, c.links.phone || c.links.whatsapp, c.links.web, c.links.tap ? `${siteUrl}/@${c.links.tap}` : '']
      .map(csvq).join(','),
  );
  return '\uFEFF' + [head.map(csvq).join(','), ...rows].join('\r\n');
}

/** Fecha local YYYY-MM-DD en la zona horaria dada. */
export function localDate(timeZone: string, offsetDays = 0, at = new Date()): string {
  const d = new Date(at.getTime() + offsetDays * 864e5);
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

export function dayDiff(dateStr: string, todayStr: string): number {
  return Math.round((Date.parse(dateStr + 'T00:00:00Z') - Date.parse(todayStr + 'T00:00:00Z')) / 864e5);
}

export function relativeDay(dateStr: string, todayStr: string): string {
  const n = dayDiff(dateStr, todayStr);
  if (n === 0) return 'hoy';
  if (n === -1) return 'ayer';
  if (n === 1) return 'mañana';
  if (n < 0 && n > -31) return `hace ${-n} días`;
  if (n > 0 && n < 31) return `en ${n} días`;
  return new Date(dateStr + 'T12:00:00Z').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** Enlaces de contacto de una persona de la agenda, listos para pintar. */
export function contactLinks(c: Pick<ContactRow, 'links'>): PublicLink[] {
  const L = c.links ?? {};
  const out: PublicLink[] = [];
  const tel = (v: string) => v.replace(/[^\d+]/g, '');
  if (L.phone) out.push({ kind: 'phone', label: 'Llamar', value: L.phone, href: `tel:${tel(L.phone)}` });
  if (L.whatsapp) out.push({ kind: 'whatsapp', label: 'WhatsApp', value: L.whatsapp, href: `https://wa.me/${L.whatsapp.replace(/\D/g, '')}` });
  if (L.instagram) out.push({ kind: 'instagram', label: 'Instagram', value: `@${L.instagram}`, href: `https://instagram.com/${L.instagram}` });
  if (L.email) out.push({ kind: 'email', label: 'Email', value: L.email, href: `mailto:${L.email}` });
  if (L.linkedin) out.push({ kind: 'linkedin', label: 'LinkedIn', value: `in/${L.linkedin}`, href: `https://www.linkedin.com/in/${L.linkedin}` });
  if (L.web) out.push({ kind: 'web', label: 'Web', value: L.web, href: `https://${L.web.replace(/^https?:\/\//, '')}` });
  return out;
}

/** Lo que se pinta en una tarjeta de la agenda: la guardada si existe, si no, lo que sabemos. */
export function cardFace(c: ContactRow): { name: string; tagline: string; meta: string; photoUrl: string | null; coverColor: string; mode: View } {
  const card = c.card;
  return {
    name: c.name,
    tagline: card?.tagline ?? '',
    meta: card?.meta || [c.role, c.company].filter(Boolean).join(' · '),
    photoUrl: card?.photoUrl ?? null,
    coverColor: card?.coverColor ?? '#475467',
    mode: asView(c.mode),
  };
}
