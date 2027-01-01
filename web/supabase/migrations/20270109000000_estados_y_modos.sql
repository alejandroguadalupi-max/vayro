-- Vayro · Estados de fiesta, modo "Conocer gente", cuenta pública/privada en Salir,
-- discotecas nuevas con entradas, ❤️ independiente del chat y ruleta de 2 a 5 horas.
-- Se puede ejecutar entera en el SQL Editor. Es idempotente.
-- Necesita haber ejecutado antes 20270108000000_salir_y_chispa.sql.

-- ---------------------------------------------------------------------------
-- 1. Perfil
--    · meet: ¿usa la parte de conocer gente (tarjeta, personas, chats, ❤️)?
--      null = aún no lo ha elegido (se trata como sí, para no quitarle nada a nadie).
--    · salir_public: en Salir, pública = se ven tus estados; privada = solo tu nombre y foto.
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists meet boolean;
alter table public.profiles add column if not exists salir_public boolean not null default true;

-- ---------------------------------------------------------------------------
-- 2. Discotecas: enlace de entradas (RRPP) y las que faltaban.
--    Ya nadie puede añadir discotecas desde la web: solo se cargan aquí.
-- ---------------------------------------------------------------------------
alter table public.venues add column if not exists tickets_url text not null default '';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'venues_tickets_url_check') then
    alter table public.venues add constraint venues_tickets_url_check check (tickets_url = '' or (tickets_url ~ '^https://[^[:space:]]+$' and char_length(tickets_url) <= 400));
  end if;
end $$;

-- Coordenadas: el edificio o la calle de su dirección en OpenStreetMap.
insert into public.venues (id, name, lat, lng, kind, zone, tags) values
  ('vy:5e0f1d00-0000-4000-8000-000000000001', 'Sentido', 28.13823, -15.43077, 'disco', 'lpa', '{"addr":"C. Los Martínez de Escobar 1"}'),
  ('vy:5e0f1d00-0000-4000-8000-000000000002', 'Sugar Las Palmas', 28.14765, -15.42389, 'disco', 'lpa', '{"addr":"Av. de los Consignatarios"}'),
  ('vy:5e0f1d00-0000-4000-8000-000000000003', 'Sala Odisea Club', 27.86480, -15.43395, 'disco', 'este', '{"addr":"C. Eucalipto 6, Arinaga"}'),
  ('vy:5e0f1d00-0000-4000-8000-000000000004', 'Ocean Club Maspalomas', 27.75990, -15.59542, 'disco', 'sur', '{"addr":"Av. Touroperador TUI 8"}'),
  ('vy:5e0f1d00-0000-4000-8000-000000000005', 'Dolce Amaro', 27.76050, -15.57200, 'disco', 'sur', '{"addr":"Av. Arquitecto Manuel de la Peña Suárez 7"}'),
  ('osm:n5405804138', 'Talleres Palermo', 28.13166, -15.44021, 'disco', 'lpa', '{"addr":"C. República Dominicana 18"}'),
  ('vy:5e0f1d00-0000-4000-8000-000000000007', 'Chester Club Las Palmas', 28.13850, -15.42992, 'disco', 'lpa', '{"addr":"C. Simón Bolívar 3"}'),
  ('vy:5e0f1d00-0000-4000-8000-000000000008', 'TAO Club & Garden', 28.12140, -15.42760, 'disco', 'lpa', '{"addr":"Paseo Alonso Quesada (Parque Doramas)"}'),
  ('vy:5e0f1d00-0000-4000-8000-000000000009', 'Monte 70', 28.05240, -15.46330, 'disco', 'lpa', '{"addr":"C. Los Lagares 15, Tafira"}'),
  ('osm:n13280403301', 'Nankurunaisa', 28.11287, -15.44960, 'disco', 'lpa', '{}'),
  ('vy:5e0f1d00-0000-4000-8000-000000000011', 'Distinto', 28.14073, -15.43325, 'disco', 'lpa', '{"addr":"C. Doctor Miguel Rosas 21"}'),
  ('osm:n6305799228', 'Garbo''s', 27.78266, -15.51953, 'disco', 'sur', '{"addr":"Av. de Wind Surfing 6, Bahía Feliz"}')
on conflict (id) do update set name = excluded.name, lat = excluded.lat, lng = excluded.lng, zone = excluded.zone, tags = excluded.tags;

-- Sentido: destacada y con su enlace de entradas. Para poner tu enlace de RRPP:
--   update public.venues set tickets_url = 'https://tu-enlace' where id = 'vy:5e0f1d00-0000-4000-8000-000000000001';
update public.venues
   set featured = true,
       promo = case when promo = '' then 'Jueves a sábado · 3 plantas · house y reggaetón' else promo end,
       tickets_url = case when tickets_url = '' then 'https://www.cierraporfuera.com/sentidoclub' else tickets_url end
 where id = 'vy:5e0f1d00-0000-4000-8000-000000000001';

-- ---------------------------------------------------------------------------
-- 3. Estados de fiesta: fotos de la noche. Los demás las ven 24 h; tú las guardas siempre.
--    Pública: las ve cualquiera de Vayro. Privada: solo tu gente (Liga y conexiones).
-- ---------------------------------------------------------------------------
create table if not exists public.statuses (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  photo_path text not null,
  venue_id text references public.venues (id) on delete set null,
  night date not null,
  caption text not null default '' check (char_length(caption) <= 120),
  created_at timestamptz not null default now()
);
create index if not exists statuses_profile on public.statuses (profile_id, created_at desc);
create index if not exists statuses_recent on public.statuses (created_at desc);
alter table public.statuses enable row level security;
drop policy if exists statuses_own on public.statuses;
create policy statuses_own on public.statuses for select to authenticated using (profile_id = (select auth.uid()));
-- Subir y borrar va por el servidor; ver los de otros, por las funciones de abajo.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('statuses', 'statuses', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- ¿Puedo ver los estados de esta persona?
create or replace function public.vy_can_see_status(viewer uuid, owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select viewer is not null and (
      viewer = owner
      or (
        not exists (
          select 1 from public.blocks k
           where (k.owner_id = viewer and k.blocked_profile_id = owner)
              or (k.owner_id = owner and k.blocked_profile_id = viewer))
        and (
          coalesce((select p.salir_public from public.profiles p where p.id = owner), true)
          or public.vy_league_mates(viewer, owner)
          or public.vy_connected(viewer, owner))));
$$;
revoke execute on function public.vy_can_see_status(uuid, uuid) from public, anon, authenticated;

-- Estados de las últimas 24 h que puedo ver, agrupados por persona (la fila de arriba de Salir).
create or replace function public.status_feed()
returns table (profile_id uuid, name text, photo_url text, handle text, n integer, last_at timestamptz, venue text, mine boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle), p.photo_url, p.handle,
         count(*)::int, max(s.created_at),
         (array_agg(v.name order by s.created_at desc))[1],
         p.id = auth.uid()
    from public.statuses s
    join public.profiles p on p.id = s.profile_id
    left join public.venues v on v.id = s.venue_id
   where s.created_at > now() - interval '24 hours'
     and public.vy_can_see_status(auth.uid(), s.profile_id)
   group by p.id
   order by (p.id = auth.uid()) desc, max(s.created_at) desc
   limit 60;
$$;

-- Los estados de una persona (24 h), si puedo verlos. Las fotos las firma el servidor.
create or replace function public.person_statuses(p_profile uuid)
returns table (id uuid, photo_path text, venue text, caption text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.photo_path, v.name, s.caption, s.created_at
    from public.statuses s
    left join public.venues v on v.id = s.venue_id
   where s.profile_id = p_profile
     and s.created_at > now() - interval '24 hours'
     and public.vy_can_see_status(auth.uid(), p_profile)
   order by s.created_at
   limit 30;
$$;

revoke execute on function public.status_feed() from public, anon;
revoke execute on function public.person_statuses(uuid) from public, anon;
grant execute on function public.status_feed() to authenticated;
grant execute on function public.person_statuses(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Quién va a cada discoteca: todos salen con nombre y foto (menos quien fue en
--    anónimo antes de este cambio). "st" = tiene estado hoy y yo lo puedo ver.
-- ---------------------------------------------------------------------------
create or replace function public.night_venues(p_night date, p_lat double precision, p_lng double precision, p_km integer)
returns table (venue_id text, name text, lat double precision, lng double precision, km double precision, people integer, mine boolean, names jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with r as (select least(greatest(coalesce(p_km, 10), 1), 60)::double precision as km),
  v as (
    select v.id, v.name, v.lat, v.lng,
           6371 * 2 * asin(sqrt(power(sin(radians(v.lat - p_lat) / 2), 2)
             + cos(radians(p_lat)) * cos(radians(v.lat)) * power(sin(radians(v.lng - p_lng) / 2), 2))) as km
      from public.venues v, r
     where v.lat between p_lat - r.km / 111.0 and p_lat + r.km / 111.0
       and v.lng between p_lng - r.km / (111.0 * greatest(cos(radians(p_lat)), 0.2))
                     and p_lng + r.km / (111.0 * greatest(cos(radians(p_lat)), 0.2))
  )
  select v.id, v.name, v.lat, v.lng, round(v.km::numeric, 1)::double precision,
         count(*)::int,
         bool_or(pl.profile_id = auth.uid()),
         coalesce(jsonb_agg(jsonb_build_object(
             'id', p.id,
             'name', coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle),
             'photo', p.photo_url,
             'handle', p.handle,
             'pub', coalesce(p.salir_public, true),
             'st', exists (select 1 from public.statuses s where s.profile_id = p.id and s.created_at > now() - interval '24 hours')
                   and public.vy_can_see_status(auth.uid(), p.id)) order by pl.created_at)
           filter (where pl.profile_id <> auth.uid() and pl.visibility <> 'anon'),
           '[]'::jsonb)
    from v
    join r on v.km <= r.km
    join public.plans pl on pl.venue_id = v.id and pl.night = p_night
    join public.profiles p on p.id = pl.profile_id
   where auth.uid() is not null
     and not exists (
       select 1 from public.blocks k
        where (k.owner_id = auth.uid() and k.blocked_profile_id = pl.profile_id)
           or (k.owner_id = pl.profile_id and k.blocked_profile_id = auth.uid()))
   group by v.id, v.name, v.lat, v.lng, v.km
   order by count(*) desc, v.km
   limit 80;
$$;

-- ---------------------------------------------------------------------------
-- 5. ❤️ independiente del chat: solo sirve para saber que os gustáis.
-- ---------------------------------------------------------------------------
-- Los chats que se habían quedado "para siempre" vuelven a ser de una noche (3 h desde ahora).
update public.chats set kept = false, expires_at = now() + interval '3 hours' where kept;

create or replace function public.mark_interest(p_to uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  mutual boolean;
  my_name text;
  their_name text;
  added integer;
begin
  if me is null or p_to is null or p_to = me then
    return false;
  end if;
  if not exists (select 1 from public.contacts c where c.owner_id = me and c.linked_profile_id = p_to) then
    raise exception 'not_connected';
  end if;
  if exists (select 1 from public.blocks b where b.owner_id = p_to and b.blocked_profile_id = me) then
    return false;
  end if;
  if not public.vy_meets(p_to) then
    return false;
  end if;
  if (select count(*) from public.interests i where i.from_id = me and i.created_at > now() - interval '1 day') >= 50 then
    raise exception 'rate_limited';
  end if;

  insert into public.interests (from_id, to_id) values (me, p_to) on conflict do nothing;
  get diagnostics added = row_count;
  mutual := exists (select 1 from public.interests i where i.from_id = p_to and i.to_id = me);
  if added > 0 and mutual then
    select coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) into my_name from public.profiles p where p.id = me;
    select coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) into their_name from public.profiles p where p.id = p_to;
    insert into public.notifications (profile_id, kind, title, body, href)
    values
      (me, 'mutual', 'Tú y ' || their_name || ' os gustáis 💘', 'Los dos os habéis dado ❤️. Ya sabéis lo que hay.', '/contactos?mutuo=1'),
      (p_to, 'mutual', 'Tú y ' || my_name || ' os gustáis 💘', 'Los dos os habéis dado ❤️. Ya sabéis lo que hay.', '/contactos?mutuo=1');
  end if;
  return mutual;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Ruleta del chat: al abrirlo, la ruleta decide cuánto dura esa noche (2 a 5 h,
--    en medias horas). La tira cualquiera de los dos y vale para ambos.
-- ---------------------------------------------------------------------------
create or replace function public.vy_open_chat(p_chat uuid, me uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c public.chats;
  other uuid;
  v_mins integer;
  my_name text;
begin
  select * into c from public.chats where id = p_chat for update;
  if c.id is null or me not in (c.a_id, c.b_id) then raise exception 'not_found'; end if;
  other := case when me = c.a_id then c.b_id else c.a_id end;
  if not public.vy_connected(me, other) then raise exception 'not_connected'; end if;
  if c.opened_at is not null then
    return greatest(0, round(extract(epoch from (c.expires_at - c.opened_at)) / 60))::int;
  end if;
  v_mins := 120 + 30 * floor(random() * 7)::int; -- 2h, 2h30 … 5h
  update public.chats set opened_at = now(), expires_at = now() + make_interval(mins => v_mins), kept = false where id = p_chat;
  select coalesce(nullif(split_part(display_name, ' ', 1), ''), handle) into my_name from public.profiles where id = me;
  insert into public.notifications (profile_id, kind, title, body, href)
  values (other, 'system', my_name || ' ha girado la ruleta del chat',
          'Tenéis ' || (v_mins / 60) || ' h' || case when v_mins % 60 > 0 then ' y 30 min' else '' end || ' para hablar esta noche. Después se borra.',
          '/chats/' || p_chat);
  return v_mins;
end;
$$;
revoke execute on function public.vy_open_chat(uuid, uuid) from public, anon, authenticated;

create or replace function public.chat_spin(p_chat uuid)
returns integer
language sql
volatile
security definer
set search_path = ''
as $$
  select public.vy_open_chat(p_chat, auth.uid());
$$;
revoke execute on function public.chat_spin(uuid) from public, anon;
grant execute on function public.chat_spin(uuid) to authenticated;

-- Enviar un mensaje. Si nadie ha girado la ruleta, el primer mensaje la gira solo.
create or replace function public.chat_send(p_chat uuid, p_body text, p_photo text default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  c public.chats;
  other uuid;
  mid uuid;
begin
  select * into c from public.chats where id = p_chat;
  if c.id is null or me not in (c.a_id, c.b_id) then raise exception 'not_found'; end if;
  other := case when me = c.a_id then c.b_id else c.a_id end;
  if not public.vy_connected(me, other) then raise exception 'not_connected'; end if;
  if c.expires_at is not null and c.expires_at <= now() then raise exception 'closed'; end if;
  if coalesce(btrim(p_body), '') = '' and p_photo is null then raise exception 'empty'; end if;
  if p_photo is not null and p_photo not like p_chat::text || '/%' then raise exception 'invalid'; end if;
  if (select count(*) from public.chat_messages where chat_id = p_chat and sender_id = me and created_at > now() - interval '1 minute') >= 30 then raise exception 'rate_limited'; end if;
  if c.opened_at is null then
    perform public.vy_open_chat(p_chat, me);
  end if;
  insert into public.chat_messages (chat_id, sender_id, body, photo_path) values (p_chat, me, left(coalesce(btrim(p_body), ''), 1000), p_photo) returning id into mid;
  return mid;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Quien no usa "Conocer gente" no recibe ❤️ ni chats nuevos.
-- ---------------------------------------------------------------------------
create or replace function public.vy_meets(p uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select meet from public.profiles where id = p), true);
$$;
revoke execute on function public.vy_meets(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
