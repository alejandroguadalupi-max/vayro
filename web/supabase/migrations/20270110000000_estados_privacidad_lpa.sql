-- Vayro · Estados de fiesta, privacidad en Salir, Las Palmas, entradas (Sentido),
-- ❤️ independiente del chat y ruleta del chat (2 a 5 horas).
-- Se puede ejecutar entera en el SQL Editor. Es idempotente y da igual si antes se
-- ejecutó o no 20270109000000_estados_y_modos.sql (esa versión se retiró).
-- Necesita haber ejecutado antes 20270108000000_salir_y_chispa.sql.
--
-- Privacidad de "¿quién va?":
--  · Cada uno elige al apuntarse: con mi nombre ('all'), solo mi Liga ('friends') o incógnito ('anon').
--  · Los nombres de una discoteca solo los ve quien también se ha apuntado a ella esa noche
--    (y tus amigos de la Liga siempre). El resto de la gente solo ve el número.
--  · Coincidencia secreta: si tú y alguien os habéis dado ❤️ los dos, veis a dónde va el otro
--    (salvo que vaya en incógnito: entonces solo si coincidís en el mismo sitio).
--  · La primera vez que sales con tu nombre hay que aceptarlo (+18). Se puede denunciar a cualquiera.

-- ---------------------------------------------------------------------------
-- 1. Discotecas: entradas (RRPP) y las que faltaban en Las Palmas.
-- ---------------------------------------------------------------------------
alter table public.venues add column if not exists tickets_url text not null default '';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'venues_tickets_url_check') then
    alter table public.venues add constraint venues_tickets_url_check
      check (tickets_url = '' or (tickets_url ~ '^https://[^[:space:]]+$' and char_length(tickets_url) <= 400));
  end if;
end $$;

-- Coordenadas: el edificio o la calle de su dirección en OpenStreetMap.
insert into public.venues (id, name, lat, lng, kind, zone, tags) values
  ('vy:5e0f1d00-0000-4000-8000-000000000001', 'Sentido', 28.13823, -15.43077, 'disco', 'lpa', '{"addr":"C. Los Martínez de Escobar 1"}'),
  ('vy:5e0f1d00-0000-4000-8000-000000000002', 'Sugar Las Palmas', 28.14765, -15.42389, 'disco', 'lpa', '{"addr":"Av. de los Consignatarios"}'),
  ('osm:n5405804138', 'Talleres Palermo', 28.13166, -15.44021, 'disco', 'lpa', '{"addr":"C. República Dominicana 18"}'),
  ('vy:5e0f1d00-0000-4000-8000-000000000007', 'Chester Club Las Palmas', 28.13850, -15.42992, 'disco', 'lpa', '{"addr":"C. Simón Bolívar 3"}'),
  ('vy:5e0f1d00-0000-4000-8000-000000000008', 'TAO Club & Garden', 28.12140, -15.42760, 'disco', 'lpa', '{"addr":"Paseo Alonso Quesada (Parque Doramas)"}'),
  ('vy:5e0f1d00-0000-4000-8000-000000000009', 'Monte 70', 28.05240, -15.46330, 'disco', 'lpa', '{"addr":"C. Los Lagares 15, Tafira"}'),
  ('osm:n13280403301', 'Nankurunaisa', 28.11287, -15.44960, 'disco', 'lpa', '{}'),
  ('vy:5e0f1d00-0000-4000-8000-000000000011', 'Distinto', 28.14073, -15.43325, 'disco', 'lpa', '{"addr":"C. Doctor Miguel Rosas 21"}')
on conflict (id) do update set name = excluded.name, lat = excluded.lat, lng = excluded.lng, zone = excluded.zone, tags = excluded.tags;

-- Sentido: destacada y con enlace de entradas. Para poner tu enlace de RRPP:
--   update public.venues set tickets_url = 'https://tu-enlace' where id = 'vy:5e0f1d00-0000-4000-8000-000000000001';
update public.venues
   set featured = true,
       promo = case when promo = '' then 'Jueves a sábado · 3 plantas · house y reggaetón' else promo end,
       tickets_url = case when tickets_url = '' then 'https://www.cierraporfuera.com/sentidoclub' else tickets_url end
 where id = 'vy:5e0f1d00-0000-4000-8000-000000000001';

-- ---------------------------------------------------------------------------
-- 2. Consentimiento para salir con tu nombre, y denuncias.
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists salir_consent_at timestamptz;

create or replace function public.accept_salir_consent()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.profiles set salir_consent_at = coalesce(salir_consent_at, now()) where id = auth.uid();
$$;
revoke execute on function public.accept_salir_consent() from public, anon;
grant execute on function public.accept_salir_consent() to authenticated;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 300),
  context text not null default '' check (char_length(context) <= 120),
  created_at timestamptz not null default now()
);
create index if not exists reports_reported on public.reports (reported_id, created_at desc);
alter table public.reports enable row level security;
drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated with check (reporter_id = (select auth.uid()) and reported_id <> (select auth.uid()));
drop policy if exists reports_own on public.reports;
create policy reports_own on public.reports for select to authenticated using (reporter_id = (select auth.uid()));
grant insert, select on public.reports to authenticated;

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
-- ---------------------------------------------------------------------------
-- 3. Planes: ¿voy yo a esa discoteca esa noche? y coincidencia secreta.
-- ---------------------------------------------------------------------------
create or replace function public.vy_goes(p uuid, p_night date, p_venue text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.plans m where m.profile_id = p and m.night = p_night and m.venue_id = p_venue);
$$;
revoke execute on function public.vy_goes(uuid, date, text) from public, anon, authenticated;

create or replace function public.vy_blocked(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.blocks k
                  where (k.owner_id = a and k.blocked_profile_id = b) or (k.owner_id = b and k.blocked_profile_id = a));
$$;
revoke execute on function public.vy_blocked(uuid, uuid) from public, anon, authenticated;

create or replace function public.set_plan(p_night date, p_venue text, p_vis text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_prev text;
  v_name text;
  v_venue text;
  o record;
begin
  if me is null or not exists (select 1 from public.profiles where id = me) then
    return 'invalid';
  end if;
  if p_vis not in ('anon', 'friends', 'all') then
    return 'invalid';
  end if;
  if p_night < current_date - 1 or p_night > current_date + 13 then
    return 'date';
  end if;
  select name into v_venue from public.venues where id = p_venue;
  if v_venue is null then
    return 'venue';
  end if;

  select venue_id into v_prev from public.plans where profile_id = me and night = p_night;
  insert into public.plans (profile_id, night, venue_id, visibility)
  values (me, p_night, p_venue, p_vis)
  on conflict (profile_id, night) do update set venue_id = excluded.venue_id, visibility = excluded.visibility, created_at = now();

  delete from public.plans where night < current_date - 7;

  if v_prev is distinct from p_venue then
    select coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) into v_name from public.profiles p where p.id = me;

    -- Aviso a los amigos de la Liga que ya iban (si no voy en incógnito).
    if p_vis <> 'anon' then
      insert into public.notifications (profile_id, kind, title, body, href)
      select o2.profile_id, 'system', left(v_name || ' también va a ' || v_venue, 120),
             'Os veis allí. Mira quién más va en Salir.', '/salir?d=' || p_venue || '&n=' || p_night
        from public.plans o2
       where o2.night = p_night and o2.venue_id = p_venue and o2.profile_id <> me
         and public.vy_league_mates(me, o2.profile_id)
         and not public.vy_blocked(me, o2.profile_id);
    end if;

    -- Coincidencia secreta: os habéis dado ❤️ los dos y vais al mismo sitio (aunque sea en incógnito).
    for o in
      select o2.profile_id, coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) as name
        from public.plans o2
        join public.profiles p on p.id = o2.profile_id
       where o2.night = p_night and o2.venue_id = p_venue and o2.profile_id <> me
         and public.vy_mutual(me, o2.profile_id)
         and not public.vy_blocked(me, o2.profile_id)
    loop
      insert into public.notifications (profile_id, kind, title, body, href) values
        (me, 'mutual', left('💘 Coincidencia: ' || o.name || ' también va a ' || v_venue, 120), 'Os habéis dado ❤️ los dos y vais al mismo sitio.', '/salir?d=' || p_venue || '&n=' || p_night),
        (o.profile_id, 'mutual', left('💘 Coincidencia: ' || v_name || ' también va a ' || v_venue, 120), 'Os habéis dado ❤️ los dos y vais al mismo sitio.', '/salir?d=' || p_venue || '&n=' || p_night);
    end loop;
  end if;
  return 'ok';
end;
$$;

-- Tus ❤️ mutuos que salen esa noche: a dónde van (si van en incógnito, solo si coincidís).
create or replace function public.night_crush(p_night date)
returns table (profile_id uuid, name text, photo_url text, venue_id text, venue text, together boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle), p.photo_url, v.id, v.name,
         public.vy_goes(auth.uid(), p_night, pl.venue_id)
    from public.plans pl
    join public.profiles p on p.id = pl.profile_id
    join public.venues v on v.id = pl.venue_id
   where pl.night = p_night
     and auth.uid() is not null
     and pl.profile_id <> auth.uid()
     and public.vy_mutual(auth.uid(), pl.profile_id)
     and not public.vy_blocked(auth.uid(), pl.profile_id)
     and (pl.visibility <> 'anon' or public.vy_goes(auth.uid(), p_night, pl.venue_id));
$$;
revoke execute on function public.night_crush(date) from public, anon;
grant execute on function public.night_crush(date) to authenticated;

-- Discotecas con gente una noche. Todos ven cuántos van; los nombres, solo quien también va
-- (o tus amigos de la Liga). "st" = tiene estado hoy y lo puedes ver.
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
             'st', exists (select 1 from public.statuses s where s.profile_id = p.id and s.created_at > now() - interval '24 hours')) order by pl.created_at)
           filter (where pl.profile_id <> auth.uid()
                     and ((pl.visibility = 'all' and public.vy_goes(auth.uid(), p_night, v.id))
                          or (pl.visibility in ('all', 'friends') and public.vy_league_mates(auth.uid(), pl.profile_id)))),
           '[]'::jsonb)
    from v
    join r on v.km <= r.km
    join public.plans pl on pl.venue_id = v.id and pl.night = p_night
    join public.profiles p on p.id = pl.profile_id
   where auth.uid() is not null
     and not public.vy_blocked(auth.uid(), pl.profile_id)
   group by v.id, v.name, v.lat, v.lng, v.km
   order by count(*) desc, v.km
   limit 80;
$$;

grant execute on function public.set_plan(date, text, text) to authenticated;
grant execute on function public.night_venues(date, double precision, double precision, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Estados de fiesta: los demás los ven 24 h; tú los guardas siempre.
--    Los ve tu gente (Liga y conexiones) y, si vas con tu nombre a una discoteca,
--    quienes también van allí esa noche.
-- ---------------------------------------------------------------------------

create or replace function public.vy_can_see_status(viewer uuid, owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select viewer is not null and (
      viewer = owner
      or (not public.vy_blocked(viewer, owner)
          and (public.vy_league_mates(viewer, owner)
               or public.vy_connected(viewer, owner)
               or exists (
                 select 1 from public.plans o
                   join public.plans m on m.venue_id = o.venue_id and m.night = o.night and m.profile_id = viewer
                  where o.profile_id = owner and o.visibility = 'all'
                    and o.night between current_date - 1 and current_date))));
$$;
revoke execute on function public.vy_can_see_status(uuid, uuid) from public, anon, authenticated;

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


notify pgrst, 'reload schema';
