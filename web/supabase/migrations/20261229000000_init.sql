-- TAP · esquema inicial (MVP 1)
--
-- Principio de seguridad: la clave pública (anon/publishable) NO puede leer ninguna tabla.
-- Cada usuario solo ve sus propias filas (RLS). El perfil público se sirve desde el servidor
-- de Next.js, que filtra los bloques según el modo activo antes de enviarlo al navegador.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- true cuando la petición viene de un usuario final (no del servidor con la clave secreta
-- ni de una migración)
create or replace function public.is_end_user()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'role', '') in ('authenticated', 'anon');
$$;

-- ---------------------------------------------------------------------------
-- Usuarios reservados e historial de usuarios (redirecciones)
-- ---------------------------------------------------------------------------
create table public.reserved_handles (
  handle text primary key
);

insert into public.reserved_handles (handle) values
  ('admin'), ('api'), ('app'), ('auth'), ('ayuda'), ('blog'), ('c'), ('q'), ('u'), ('help'),
  ('login'), ('logout'), ('panel'), ('perfil'), ('privacidad'), ('precios'), ('root'),
  ('soporte'), ('support'), ('tap'), ('tapcase'), ('www'), ('null'), ('undefined'),
  ('apple'), ('instagram'), ('tiktok'), ('linkedin'), ('google'), ('spotify'), ('youtube');

create table public.handle_history (
  old_handle text primary key,
  profile_id uuid not null,
  changed_at timestamptz not null default now()
);

-- solo accesibles desde funciones internas y el servidor
alter table public.reserved_handles enable row level security;
alter table public.handle_history enable row level security;

-- ---------------------------------------------------------------------------
-- Perfiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9._]{3,24}$'),
  display_name text not null default '' check (char_length(display_name) <= 60),
  tagline text not null default '' check (char_length(tagline) <= 100),
  city text not null default '' check (char_length(city) <= 60),
  cover_color text not null default '#2F45FF' check (cover_color ~ '^#[0-9A-Fa-f]{6}$'),
  photo_url text check (photo_url is null or char_length(photo_url) <= 500),
  verified boolean not null default false,
  social jsonb not null default '{}'::jsonb,
  about text not null default '' check (char_length(about) <= 400),
  interests text[] not null default '{}' check (cardinality(interests) <= 12),
  icebreakers text[] not null default '{}' check (cardinality(icebreakers) <= 3),
  seeking text not null default '' check (char_length(seeking) <= 60),
  pro jsonb not null default '{}'::jsonb,
  projects jsonb not null default '[]'::jsonb check (jsonb_array_length(projects) <= 4),
  offers text[] not null default '{}' check (cardinality(offers) <= 12),
  seeks text[] not null default '{}' check (cardinality(seeks) <= 12),
  contact jsonb not null default '{}'::jsonb,
  visibility jsonb not null default '{
    "social":   {"social": true,  "about": true,  "ice": true,  "seeking": false, "pro": false, "projects": false, "opps": false, "contact": false},
    "business": {"social": false, "about": false, "ice": false, "seeking": false, "pro": true,  "projects": true,  "opps": true,  "contact": false}
  }'::jsonb,
  default_view text not null default 'social' check (default_view in ('social', 'night', 'business')),
  schedule_on boolean not null default false,
  schedule jsonb not null default '[]'::jsonb check (jsonb_array_length(schedule) <= 12),
  view_override jsonb,
  timezone text not null default 'Europe/Madrid',
  request_policy text not null default 'aftertap' check (request_policy in ('anyone', 'aftertap', 'nobody')),
  visit_counter boolean not null default true,
  categories text[] not null default '{Social,Citas,Amigos,Business,Clientes,Colaboradores}'
    check (cardinality(categories) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Reglas sobre el usuario (@handle) y campos que el usuario no puede tocar
create or replace function public.profiles_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.handle is distinct from old.handle then
    if exists (select 1 from public.reserved_handles r where r.handle = new.handle) then
      raise exception 'handle_reserved' using errcode = 'P0001';
    end if;
    -- un usuario antiguo de otra persona queda bloqueado 90 días
    if exists (
      select 1 from public.handle_history h
      where h.old_handle = new.handle
        and h.profile_id <> new.id
        and h.changed_at > now() - interval '90 days'
    ) then
      raise exception 'handle_recently_used' using errcode = 'P0001';
    end if;
  end if;

  if public.is_end_user() then
    if tg_op = 'INSERT' then
      new.verified := false;
    else
      new.verified := old.verified;
      new.id := old.id;
      new.created_at := old.created_at;
    end if;
  end if;

  if tg_op = 'UPDATE' and new.handle is distinct from old.handle then
    insert into public.handle_history (old_handle, profile_id)
    values (old.handle, old.id)
    on conflict (old_handle) do update set profile_id = excluded.profile_id, changed_at = now();
    delete from public.handle_history where old_handle = new.handle and profile_id = new.id;
  end if;
  return new;
end;
$$;

create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.profiles_guard();

alter table public.profiles enable row level security;

create policy "profiles: el dueño lee" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: el dueño crea el suyo" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles: el dueño edita" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Fundas (dispositivos NFC)
-- ---------------------------------------------------------------------------
create table public.devices (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  activation_hash text not null,
  owner_id uuid references public.profiles (id) on delete set null,
  status text not null default 'unclaimed' check (status in ('unclaimed', 'active', 'disabled')),
  model text not null default 'iPhone Pro',
  skin text not null default '',
  activated_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.devices enable row level security;
create policy "devices: el dueño ve las suyas" on public.devices
  for select to authenticated using (owner_id = (select auth.uid()));

create table public.device_claim_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index device_claim_attempts_user on public.device_claim_attempts (user_id, created_at desc);
alter table public.device_claim_attempts enable row level security;

-- Activar una funda con su código de activación. Devuelve: ok | invalid | rate_limited | no_profile | already_yours
create or replace function public.claim_device(p_code text, p_activation text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_dev public.devices;
begin
  if v_uid is null then
    return 'invalid';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid) then
    return 'no_profile';
  end if;
  if (select count(*) from public.device_claim_attempts
      where user_id = v_uid and created_at > now() - interval '1 hour') >= 5 then
    return 'rate_limited';
  end if;

  select * into v_dev from public.devices where code = upper(trim(p_code)) for update;

  if found and v_dev.owner_id = v_uid then
    return 'already_yours';
  end if;

  if not found
     or v_dev.status <> 'unclaimed'
     or v_dev.activation_hash <> extensions.crypt(upper(trim(p_activation)), v_dev.activation_hash) then
    insert into public.device_claim_attempts (user_id) values (v_uid);
    return 'invalid';
  end if;

  update public.devices
     set owner_id = v_uid, status = 'active', activated_at = now()
   where id = v_dev.id;
  return 'ok';
end;
$$;

-- Desactivar o reactivar una funda propia
create or replace function public.set_device_status(p_device uuid, p_status text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_status not in ('active', 'disabled') then
    return false;
  end if;
  update public.devices
     set status = p_status
   where id = p_device and owner_id = auth.uid() and status <> 'unclaimed';
  return found;
end;
$$;

revoke execute on function public.claim_device(text, text) from public, anon;
revoke execute on function public.set_device_status(uuid, text) from public, anon;
grant execute on function public.claim_device(text, text) to authenticated;
grant execute on function public.set_device_status(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Agenda de contactos
-- ---------------------------------------------------------------------------
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  linked_profile_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  links jsonb not null default '{}'::jsonb,
  role text not null default '' check (char_length(role) <= 100),
  company text not null default '' check (char_length(company) <= 100),
  offers text[] not null default '{}',
  seeks text[] not null default '{}',
  category text not null default 'Social' check (char_length(category) between 1 and 30),
  status text not null default 'nuevo' check (status in ('nuevo', 'hablando', 'seguimiento', 'hecho')),
  met_on date not null default current_date,
  place text not null default '' check (char_length(place) <= 120),
  event text not null default '' check (char_length(event) <= 120),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  note text not null default '' check (char_length(note) <= 4000),
  reminder_on date,
  reminder_text text not null default '' check (char_length(reminder_text) <= 200),
  reminder_done boolean not null default false,
  source text not null default 'manual' check (source in ('nfc', 'qr', 'link', 'manual', 'exchange')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index contacts_owner_met on public.contacts (owner_id, met_on desc);
create index contacts_owner_reminder on public.contacts (owner_id, reminder_on) where reminder_on is not null and not reminder_done;
create unique index contacts_owner_linked on public.contacts (owner_id, linked_profile_id) where linked_profile_id is not null;

create trigger contacts_touch before update on public.contacts
  for each row execute function public.touch_updated_at();

alter table public.contacts enable row level security;
create policy "contacts: el dueño lee" on public.contacts
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "contacts: el dueño crea" on public.contacts
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "contacts: el dueño edita" on public.contacts
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "contacts: el dueño borra" on public.contacts
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Cuando alguien borra su cuenta, sus datos desaparecen de las agendas ajenas.
-- Se quedan el nombre y lo que escribió el dueño de la agenda (nota, etiquetas, lugar).
create or replace function public.scrub_linked_contacts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.contacts
     set links = '{}'::jsonb, role = '', company = '', offers = '{}', seeks = '{}'
   where linked_profile_id = old.id;
  return old;
end;
$$;

create trigger profiles_scrub before delete on public.profiles
  for each row execute function public.scrub_linked_contacts();

-- ---------------------------------------------------------------------------
-- Solicitudes de intercambio ("Enviarle el mío")
-- Se crean solo desde el servidor (validación, anti-spam). El destinatario las lee y borra.
-- ---------------------------------------------------------------------------
create table public.exchange_requests (
  id uuid primary key default gen_random_uuid(),
  to_profile_id uuid not null references public.profiles (id) on delete cascade,
  from_profile_id uuid references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('lite', 'tap')),
  view text check (view in ('social', 'business')),
  name text not null check (char_length(name) between 1 and 60),
  instagram text not null default '' check (char_length(instagram) <= 40),
  phone text not null default '' check (char_length(phone) <= 24),
  message text not null default '' check (char_length(message) <= 140),
  via text not null default 'link' check (via in ('nfc', 'qr', 'link')),
  ip_hash text,
  consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create index exchange_requests_to on public.exchange_requests (to_profile_id, created_at desc);
create index exchange_requests_ip on public.exchange_requests (ip_hash, created_at desc);
create unique index exchange_requests_pair on public.exchange_requests (from_profile_id, to_profile_id) where from_profile_id is not null;

alter table public.exchange_requests enable row level security;
create policy "requests: el destinatario lee" on public.exchange_requests
  for select to authenticated using (to_profile_id = (select auth.uid()));
create policy "requests: el destinatario borra" on public.exchange_requests
  for delete to authenticated using (to_profile_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Bloqueos y denuncias
-- ---------------------------------------------------------------------------
create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_profile_id uuid references public.profiles (id) on delete cascade,
  blocked_ip_hash text,
  label text not null default '' check (char_length(label) <= 60),
  created_at timestamptz not null default now(),
  check (blocked_profile_id is not null or blocked_ip_hash is not null)
);
create index blocks_owner on public.blocks (owner_id);

alter table public.blocks enable row level security;
create policy "blocks: el dueño lee" on public.blocks
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "blocks: el dueño crea" on public.blocks
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "blocks: el dueño borra" on public.blocks
  for delete to authenticated using (owner_id = (select auth.uid()));

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  target_profile_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('impersonation', 'inappropriate', 'spam', 'minor', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  reporter_id uuid references auth.users (id) on delete set null,
  ip_hash text,
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
-- sin políticas: solo el servidor (clave secreta) escribe y lee

-- ---------------------------------------------------------------------------
-- Contador agregado de visitas (nunca quién: solo cuántas por semana y modo)
-- ---------------------------------------------------------------------------
create table public.profile_visits (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null,
  view text not null check (view in ('social', 'night', 'business')),
  count integer not null default 0,
  primary key (profile_id, week_start, view)
);
alter table public.profile_visits enable row level security;
create policy "visits: el dueño lee" on public.profile_visits
  for select to authenticated using (profile_id = (select auth.uid()));

create or replace function public.count_visit(p_profile uuid, p_view text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.profile_visits (profile_id, week_start, view, count)
  values (p_profile, date_trunc('week', now() at time zone 'Europe/Madrid')::date, p_view, 1)
  on conflict (profile_id, week_start, view) do update set count = public.profile_visits.count + 1;
$$;
revoke execute on function public.count_visit(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Fotos de perfil (bucket público: la foto siempre forma parte de la cabecera visible)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "avatars: el dueño lee su carpeta" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: el dueño sube a su carpeta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: el dueño actualiza su carpeta" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: el dueño borra su carpeta" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Limpieza: solicitudes caducadas (programar con pg_cron en producción)
-- ---------------------------------------------------------------------------
create or replace function public.purge_expired()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.exchange_requests where expires_at < now();
  delete from public.device_claim_attempts where created_at < now() - interval '1 day';
  delete from public.handle_history where changed_at < now() - interval '90 days';
$$;
revoke execute on function public.purge_expired() from public, anon, authenticated;
