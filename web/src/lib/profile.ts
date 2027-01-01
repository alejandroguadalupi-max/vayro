// Lógica de dominio del perfil. Sin dependencias de servidor: la usan tanto las páginas
// del servidor como la vista previa del editor en el navegador.
import { asStyle, type CardStyle } from './cardstyle';

export const VIEWS = ['night', 'business'] as const;
export type View = (typeof VIEWS)[number];

export const VIEW_LABEL: Record<View, string> = { night: 'Night', business: 'Business' };
export const VIEW_HINT: Record<View, string> = {
  night: 'Para salir y conocer gente: redes, sobre ti, rompehielos y el juego.',
  business: 'Para el trabajo: empresa, servicios, proyectos y contacto.',
};

/** Los datos antiguos pueden traer 'social': ahora es Night. */
export const asView = (v: unknown): View => (v === 'business' ? 'business' : 'night');

export const BLOCK_KEYS = ['social', 'about', 'ice', 'seeking', 'pro', 'projects', 'opps', 'contact'] as const;
export type BlockKey = (typeof BLOCK_KEYS)[number];

export const BLOCK_LABEL: Record<BlockKey, string> = {
  social: 'Redes sociales',
  about: 'Sobre mí',
  ice: 'Rompehielos',
  seeking: 'Qué busco',
  pro: 'Profesional',
  projects: 'Proyectos',
  opps: 'Oportunidades',
  contact: 'Contacto directo',
};

/** Night nunca muestra los bloques de trabajo. */
export const NIGHT_HIDDEN: readonly BlockKey[] = ['pro', 'projects', 'opps'];

export type BlockVisibility = Record<BlockKey, boolean>;
/** `social` guarda la visibilidad de Night (nombre heredado de cuando existía el modo Social). */
export type Visibility = { social: BlockVisibility; business: BlockVisibility };
/** Clave de almacenamiento de la visibilidad de cada modo. */
export const VIS_KEY: Record<View, keyof Visibility> = { night: 'social', business: 'business' };

export type GamePair = { a: string; b: string; pick: 0 | 1 | null };
export type Taglines = Partial<Record<View, string>>;

export const SOCIAL_NETWORKS = [
  { key: 'instagram', label: 'Instagram', url: (h: string) => `https://instagram.com/${h}` },
  { key: 'tiktok', label: 'TikTok', url: (h: string) => `https://www.tiktok.com/@${h}` },
  { key: 'spotify', label: 'Spotify', url: (h: string) => `https://open.spotify.com/user/${h}` },
  { key: 'youtube', label: 'YouTube', url: (h: string) => `https://www.youtube.com/@${h}` },
  { key: 'x', label: 'X', url: (h: string) => `https://x.com/${h}` },
] as const;
export type SocialKey = (typeof SOCIAL_NETWORKS)[number]['key'];
export type Social = Partial<Record<SocialKey, string>>;

export type Pro = { company?: string; role?: string; what?: string; services?: string[]; web?: string; linkedin?: string; email?: string };
export type Contact = { email?: string; whatsapp?: string; phone?: string };
export type Project = { title: string; description?: string; url?: string };
export type ScheduleRule = { id: string; view: View; days: number[]; from: string; to: string };
export type ViewOverride = { view: View; until: string } | null;
export type RequestPolicy = 'anyone' | 'aftertap' | 'nobody';

/** Fila de `profiles` tal como la devuelve la base de datos. Nunca se envía entera al visitante. */
export type ProfileRow = {
  id: string;
  handle: string;
  display_name: string;
  tagline: string;
  taglines: Taglines;
  game: GamePair[];
  city: string;
  cover_color: string;
  photo_url: string | null;
  verified: boolean;
  social: Social;
  about: string;
  interests: string[];
  icebreakers: string[];
  seeking: string;
  pro: Pro;
  projects: Project[];
  offers: string[];
  seeks: string[];
  contact: Contact;
  visibility: Visibility;
  default_view: View;
  schedule_on: boolean;
  schedule: ScheduleRule[];
  view_override: ViewOverride;
  timezone: string;
  request_policy: RequestPolicy;
  visit_counter: boolean;
  categories: string[];
  paused: boolean;
  /** Estilo de la tarjeta (tema, fondo, letra, pegatina). Puede faltar si la base de datos aún no lo tiene. */
  card_style?: unknown;
  pass_style?: unknown;
  /** Usa la parte de conocer gente (tarjeta, personas, chats, ❤️). null = aún no lo ha elegido. */
  meet?: boolean | null;
  /** En Salir: pública (se ven sus estados) o privada (solo nombre y foto). */
  salir_public?: boolean;
  created_at?: string;
  updated_at?: string;
};

export const DEFAULT_VISIBILITY: Visibility = {
  social: { social: true, about: true, ice: true, seeking: false, pro: false, projects: false, opps: false, contact: false },
  business: { social: false, about: false, ice: false, seeking: false, pro: true, projects: true, opps: true, contact: false },
};

export function visibilityFor(v: Visibility | null | undefined, view: View): BlockVisibility {
  const base = view === 'business' ? v?.business : v?.social;
  const fallback = view === 'business' ? DEFAULT_VISIBILITY.business : DEFAULT_VISIBILITY.social;
  const out = { ...fallback, ...(base ?? {}) } as BlockVisibility;
  if (view === 'night') for (const k of NIGHT_HIDDEN) out[k] = false;
  return out;
}

// ---------------------------------------------------------------------------
// Modo activo según horario, en la zona horaria del dueño
// ---------------------------------------------------------------------------
const WEEKDAY: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const fmtCache = new Map<string, Intl.DateTimeFormat>();

/** Día de la semana (0 = domingo) y minutos desde medianoche en la zona horaria dada. */
export function localParts(date: Date, timeZone: string): { dow: number; minutes: number } {
  let f = fmtCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    fmtCache.set(timeZone, f);
  }
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  return { dow: WEEKDAY[p.weekday] ?? 0, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

type ScheduleSource = Pick<ProfileRow, 'schedule_on' | 'schedule' | 'default_view' | 'timezone'>;

/** Regla programada que aplica en ese instante, o null. Las franjas que cruzan la medianoche cuentan para el día en que empiezan. */
export function scheduledRule(p: ScheduleSource, at: Date): ScheduleRule | null {
  if (!p.schedule_on) return null;
  const { dow, minutes } = localParts(at, p.timezone || 'Europe/Madrid');
  for (const r of p.schedule ?? []) {
    const from = toMinutes(r.from);
    const to = toMinutes(r.to);
    if (from < to) {
      if (r.days.includes(dow) && minutes >= from && minutes < to) return r;
    } else if (from > to) {
      if ((r.days.includes(dow) && minutes >= from) || (r.days.includes((dow + 6) % 7) && minutes < to)) return r;
    }
  }
  return null;
}

export const scheduledView = (p: ScheduleSource, at: Date): View => asView(scheduledRule(p, at)?.view ?? p.default_view);

/** De momento Vayro es solo para salir: todo se ve en modo Night. Poner a false para volver a tener Business. */
export const NIGHT_ONLY = true;

export function activeView(p: ScheduleSource & Pick<ProfileRow, 'view_override'>, at = new Date()): View {
  if (NIGHT_ONLY) return 'night';
  const o = p.view_override;
  if (o && new Date(o.until).getTime() > at.getTime()) return asView(o.view);
  return scheduledView(p, at);
}

/** Próximo instante (en pasos de 15 min, hasta 7 días) en que cambia el modo programado. */
export function nextScheduledChange(p: ScheduleSource, from = new Date()): Date | null {
  const current = scheduledView(p, from);
  const t = new Date(from);
  t.setUTCSeconds(0, 0);
  t.setUTCMinutes(Math.ceil((t.getUTCMinutes() + 1) / 15) * 15);
  for (let i = 0; i < 7 * 96; i++) {
    if (scheduledView(p, t) !== current) return t;
    t.setUTCMinutes(t.getUTCMinutes() + 15);
  }
  return null;
}

/**
 * Cambio manual de modo. Con programación, el cambio manual manda hasta el siguiente cambio
 * programado; sin programación, pasa a ser el modo por defecto.
 */
export function manualViewChange(p: ScheduleSource, view: View, now = new Date()): Pick<ProfileRow, 'default_view' | 'view_override'> {
  if (!p.schedule_on) return { default_view: view, view_override: null };
  if (view === scheduledView(p, now)) return { default_view: p.default_view, view_override: null };
  const next = nextScheduledChange(p, now);
  if (!next) return { default_view: view, view_override: null };
  return { default_view: p.default_view, view_override: { view, until: next.toISOString() } };
}

// ---------------------------------------------------------------------------
// Perfil público: solo lo que el modo permite ver
// ---------------------------------------------------------------------------
export type PublicLink = { kind: SocialKey | 'web' | 'linkedin' | 'email' | 'whatsapp' | 'phone'; label: string; value: string; href: string };

export type PublicProfile = {
  handle: string;
  view: View;
  name: string;
  tagline: string;
  meta: string;
  photoUrl: string | null;
  coverColor: string;
  verified: boolean;
  social: PublicLink[];
  about: { text: string; interests: string[] } | null;
  icebreakers: string[];
  seeking: string | null;
  pro: { role: string; company: string; what: string; services: string[]; links: PublicLink[] } | null;
  projects: Project[];
  opps: { offers: string[]; seeks: string[] } | null;
  contact: PublicLink[];
  /** Juego «¿Cuánto coincidimos?» (solo en Night). */
  game: GamePair[];
  /** Cómo se ve la tarjeta. Las tarjetas guardadas antes no lo traen: usa asStyle(). */
  style?: CardStyle;
};

const clean = (s: string | undefined | null) => (s ?? '').trim();

/** Frase de cabecera de cada modo, independiente. Night hereda la frase antigua si aún no tiene la suya. */
export const taglineFor = (p: Pick<ProfileRow, 'tagline' | 'taglines'>, view: View) => {
  const own = p.taglines?.[view];
  if (typeof own === 'string') return clean(own);
  return view === 'night' ? clean(p.tagline) : '';
};

export function webHref(web: string): string {
  const w = clean(web).replace(/^https?:\/\//i, '');
  return `https://${w}`;
}

export function toPublic(p: ProfileRow, view: View): PublicProfile {
  const v = visibilityFor(p.visibility, view);
  const pro = p.pro ?? {};
  const contact = p.contact ?? {};

  const social: PublicLink[] = v.social
    ? SOCIAL_NETWORKS.filter((n) => clean(p.social?.[n.key])).map((n) => {
        const h = clean(p.social[n.key]);
        return { kind: n.key, label: n.label, value: `@${h}`, href: n.url(h) };
      })
    : [];

  const proLinks: PublicLink[] = [];
  if (clean(pro.web)) proLinks.push({ kind: 'web', label: 'Web', value: clean(pro.web).replace(/^https?:\/\//i, ''), href: webHref(pro.web!) });
  if (clean(pro.linkedin)) proLinks.push({ kind: 'linkedin', label: 'LinkedIn', value: `in/${clean(pro.linkedin)}`, href: `https://www.linkedin.com/in/${clean(pro.linkedin)}` });
  if (clean(pro.email)) proLinks.push({ kind: 'email', label: 'Email profesional', value: clean(pro.email), href: `mailto:${clean(pro.email)}` });

  const contactLinks: PublicLink[] = [];
  if (clean(contact.whatsapp)) contactLinks.push({ kind: 'whatsapp', label: 'WhatsApp', value: clean(contact.whatsapp), href: `https://wa.me/${clean(contact.whatsapp).replace(/\D/g, '')}` });
  if (clean(contact.email)) contactLinks.push({ kind: 'email', label: 'Email', value: clean(contact.email), href: `mailto:${clean(contact.email)}` });
  if (clean(contact.phone)) contactLinks.push({ kind: 'phone', label: 'Teléfono', value: clean(contact.phone), href: `tel:${clean(contact.phone).replace(/[^\d+]/g, '')}` });

  const hasPro = v.pro && (clean(pro.company) || clean(pro.role) || clean(pro.what) || proLinks.length > 0);

  return {
    handle: p.handle,
    view,
    name: clean(p.display_name),
    tagline: taglineFor(p, view),
    meta: view === 'business' ? [clean(pro.role), clean(pro.company)].filter(Boolean).join(' · ') : clean(p.city),
    photoUrl: p.photo_url,
    coverColor: p.cover_color,
    verified: p.verified,
    social,
    about: v.about && (clean(p.about) || p.interests?.length) ? { text: clean(p.about), interests: p.interests ?? [] } : null,
    icebreakers: v.ice ? (p.icebreakers ?? []).filter(Boolean) : [],
    seeking: v.seeking && clean(p.seeking) ? clean(p.seeking) : null,
    pro: hasPro
      ? { role: clean(pro.role), company: clean(pro.company), what: clean(pro.what), services: pro.services ?? [], links: proLinks }
      : null,
    projects: v.projects ? (p.projects ?? []).filter((x) => clean(x.title)) : [],
    opps: v.opps && (p.offers?.length || p.seeks?.length) ? { offers: p.offers ?? [], seeks: p.seeks ?? [] } : null,
    contact: v.contact ? contactLinks : [],
    game: view === 'night' ? (p.game ?? []).filter((g) => clean(g.a) && clean(g.b) && g.pick !== null).slice(0, 8) : [],
    style: asStyle(p.card_style),
  };
}

/** En qué modo cuenta un encuentro: Night si cualquiera de los dos estaba en Night. */
export const meetMode = (mine: View, theirs: View): View => (mine === 'night' || theirs === 'night' ? 'night' : mine);

/** Enlaces que se copian a la agenda de quien guarda el perfil (solo lo visible). */
export function contactSnapshot(pub: PublicProfile) {
  const links: Record<string, string> = {};
  for (const l of pub.social) if (l.kind === 'instagram') links.instagram = l.value.replace(/^@/, '');
  for (const l of [...(pub.pro?.links ?? []), ...pub.contact]) {
    if (l.kind === 'linkedin') links.linkedin = l.value.replace(/^in\//, '');
    if (l.kind === 'email' && !links.email) links.email = l.value;
    if (l.kind === 'whatsapp') links.whatsapp = l.value;
    if (l.kind === 'phone') links.phone = l.value;
    if (l.kind === 'web') links.web = l.value;
  }
  return {
    links,
    role: pub.pro?.role ?? '',
    company: pub.pro?.company ?? '',
    offers: pub.opps?.offers ?? [],
    seeks: pub.opps?.seeks ?? [],
  };
}

/** ¿Usa la parte de conocer gente? Si aún no lo ha elegido, sí (no se le quita nada). */
export const meets = (p: Pick<ProfileRow, 'meet'>): boolean => p.meet !== false;
