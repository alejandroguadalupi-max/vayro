import { z } from 'zod';
import { BLOCK_KEYS, VIEWS } from '@/lib/profile';
import { HANDLE_RE } from '@/lib/handle';
import { STATUSES } from '@/lib/contacts';

const text = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`);
const opt = (max: number) => text(max).optional().default('');
const userName = z
  .string()
  .trim()
  .transform((s) => s.replace(/^@/, ''))
  .refine((s) => s === '' || /^[A-Za-z0-9._-]{1,40}$/.test(s), 'Usuario no válido: solo letras, números, punto, guion o guion bajo.');
const webAddr = z
  .string()
  .trim()
  .transform((s) => s.replace(/^https?:\/\//i, '').replace(/\/+$/, ''))
  .refine((s) => s === '' || /^[\w-]+(\.[\w-]+)+(\/[^\s"'<>]*)?$/.test(s), 'Dirección web no válida.');
const emailOrEmpty = z.string().trim().max(120).refine((s) => s === '' || z.email().safeParse(s).success, 'Email no válido.');
const phone = z.string().trim().max(24).refine((s) => s === '' || /^\+?[\d\s().-]{6,23}$/.test(s), 'Teléfono no válido.');
const chipList = (maxItems: number, maxLen: number) =>
  z.array(text(maxLen).min(1)).max(maxItems, `Máximo ${maxItems}.`).default([]);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora no válida.');

export const viewSchema = z.enum(VIEWS);

const blockVis = z.object(Object.fromEntries(BLOCK_KEYS.map((k) => [k, z.boolean()])) as Record<(typeof BLOCK_KEYS)[number], z.ZodBoolean>);

export const profileEditSchema = z.object({
  display_name: text(60).min(1, 'Escribe tu nombre.'),
  tagline: opt(100),
  taglines: z.object({ night: opt(100), business: opt(100) }).default({ night: '', business: '' }),
  game: z
    .array(z.object({ a: text(40), b: text(40), pick: z.union([z.literal(0), z.literal(1), z.null()]) }))
    .max(8, 'Máximo 8 preguntas.')
    .default([]),
  city: opt(60),
  cover_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  photo_url: z.string().url().max(500).nullable(),
  social: z.object({
    instagram: userName.optional().default(''),
    tiktok: userName.optional().default(''),
    spotify: userName.optional().default(''),
    youtube: userName.optional().default(''),
    x: userName.optional().default(''),
  }),
  about: opt(400),
  interests: chipList(12, 40),
  icebreakers: chipList(3, 140),
  seeking: opt(60),
  pro: z.object({
    company: opt(100),
    role: opt(100),
    what: opt(240),
    services: chipList(12, 40),
    web: webAddr.optional().default(''),
    linkedin: userName.optional().default(''),
    email: emailOrEmpty.optional().default(''),
  }),
  projects: z
    .array(z.object({ title: text(80), description: opt(160), url: webAddr.optional().default('') }))
    .max(4)
    .default([]),
  offers: chipList(12, 60),
  seeks: chipList(12, 60),
  contact: z.object({ email: emailOrEmpty.optional().default(''), whatsapp: phone.optional().default(''), phone: phone.optional().default('') }),
  visibility: z.object({ social: blockVis, business: blockVis }),
});
export type ProfileEdit = z.infer<typeof profileEditSchema>;

export const scheduleSchema = z.object({
  schedule_on: z.boolean(),
  default_view: viewSchema,
  schedule: z
    .array(
      z.object({
        id: z.string().min(1).max(40),
        view: viewSchema,
        days: z.array(z.number().int().min(0).max(6)).min(1, 'Cada franja necesita al menos un día.').max(7),
        from: hhmm,
        to: hhmm,
      }).refine((r) => r.from !== r.to, 'Una franja no puede empezar y terminar a la misma hora.'),
    )
    .max(12),
  timezone: z.string().min(1).max(60).refine((tz) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, 'Zona horaria no válida.'),
});

export const onboardingSchema = z.object({
  handle: z.string().trim().toLowerCase().regex(HANDLE_RE, 'De 3 a 24 caracteres: minúsculas, números, punto o guion bajo.'),
  display_name: text(60).min(1, 'Escribe tu nombre.'),
  tagline: opt(100),
  instagram: userName.optional().default(''),
  phone: phone.optional().default(''),
  show_phone: z.literal('on').optional(),
  default_view: z.enum(['night', 'business']).catch('night'),
});

export const liteRequestSchema = z
  .object({
    handle: z.string().trim().toLowerCase().regex(HANDLE_RE),
    name: text(60).min(1, 'Escribe tu nombre.'),
    instagram: userName.optional().default(''),
    phone: phone.optional().default(''),
    message: opt(140),
    consent: z.literal('on', { error: 'Necesitamos tu consentimiento para enviar los datos.' }),
    t: z.string().max(80).optional().default(''),
    via: z.enum(['nfc', 'qr', 'link']).catch('link'),
  })
  .refine((d) => d.instagram || d.phone, { message: 'Deja tu Instagram o tu teléfono para que pueda escribirte.', path: ['instagram'] });

export const saveFromProfileSchema = z.object({
  handle: z.string().trim().toLowerCase().regex(HANDLE_RE),
  category: text(30).min(1),
  place: opt(120),
  note: opt(4000),
  remind_in: z.coerce.number().int().min(0).max(90).catch(0),
  via: z.enum(['nfc', 'qr', 'link']).catch('link'),
});

export const contactSchema = z.object({
  name: text(80).min(1, 'El nombre es obligatorio.'),
  category: text(30).min(1),
  status: z.enum(STATUSES),
  met_on: z.iso.date('Fecha no válida.'),
  place: opt(120),
  event: opt(120),
  tags: chipList(20, 30),
  note: opt(4000),
  reminder_on: z.union([z.iso.date(), z.literal('')]).transform((v) => v || null),
  reminder_text: opt(200),
  reminder_done: z.boolean(),
});

export const newContactSchema = z.object({
  name: text(80).min(1, 'El nombre es obligatorio.'),
  link: opt(300),
  phone: phone.optional().default(''),
  email: emailOrEmpty.optional().default(''),
  category: text(30).min(1),
  place: opt(120),
  event: opt(120),
  note: opt(4000),
});

export const firstError = (e: z.ZodError) => e.issues[0]?.message ?? 'Revisa los datos.';
