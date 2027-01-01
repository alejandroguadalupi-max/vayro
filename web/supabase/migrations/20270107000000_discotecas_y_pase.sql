-- Vayro · Discotecas reales en "¿Dónde salís?" y estilo propio para "Mi tarjeta".
-- Se puede ejecutar entera en el SQL Editor. Es idempotente y no hace falta haber
-- ejecutado antes 20270106000000_planes.sql (si se ejecutó, esto lo actualiza).
--
-- Cómo funciona:
--  · Cada plan apunta a una discoteca concreta (de OpenStreetMap o marcada en el mapa),
--    así "Sentido" y "discoteca sentido" son el mismo sitio.
--  · Cualquiera ve cuánta gente va a cada discoteca en un radio de X km.
--  · Los nombres solo se ven si esa persona lo permite: 'all' (todos), 'friends'
--    (sus amigos de la Liga) o 'anon' (solo cuenta en el número).

-- ---------------------------------------------------------------------------
-- Discotecas
-- ---------------------------------------------------------------------------
create table if not exists public.venues (
  id text primary key check (id ~ '^(osm:[nwr][0-9]{1,15}|vy:[0-9a-f-]{36})$'),
  name text not null check (char_length(name) between 2 and 80),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists venues_lat_lng on public.venues (lat, lng);
alter table public.venues enable row level security;
drop policy if exists venues_read on public.venues;
create policy venues_read on public.venues for select to authenticated using (true);
revoke insert, update, delete on public.venues from anon, authenticated;
grant select on public.venues to authenticated;
-- Las discotecas las da de alta el servidor (comprueba que existen en OpenStreetMap
-- o que no hay otra igual al lado), nunca el navegador directamente.

-- ---------------------------------------------------------------------------
-- Planes
-- ---------------------------------------------------------------------------
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  night date not null,
  created_at timestamptz not null default now(),
  unique (profile_id, night)
);
-- Columnas de la versión anterior (texto libre): ya no se usan.
alter table public.plans add column if not exists place text;
alter table public.plans add column if not exists place_key text;
alter table public.plans alter column place drop not null;
alter table public.plans alter column place_key drop not null;
alter table public.plans add column if not exists venue_id text references public.venues (id) on delete cascade;
alter table public.plans add column if not exists visibility text not null default 'friends';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'plans_visibility_check') then
    alter table public.plans add constraint plans_visibility_check check (visibility in ('anon', 'friends', 'all'));
  end if;
end $$;
delete from public.plans where venue_id is null;
create index if not exists plans_night_venue on public.plans (night, venue_id);

alter table public.plans enable row level security;
drop policy if exists plans_own_select on public.plans;
create policy plans_own_select on public.plans for select to authenticated using (profile_id = auth.uid());
revoke insert, update, delete on public.plans from anon, authenticated;
grant select on public.plans to authenticated;

drop function if exists public.set_plan(date, text, text);
drop function if exists public.friends_plans(date, date);
drop function if exists public.popular_plans(date, date);

-- ¿Comparto alguna liga con esta persona?
create or replace function public.vy_league_mates(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.league_members x
      join public.league_members y on y.league_id = x.league_id
     where x.profile_id = a and y.profile_id = b);
$$;
revoke execute on function public.vy_league_mates(uuid, uuid) from public, anon, authenticated;

-- Apuntarme a una discoteca una noche. Devuelve 'ok', 'date', 'venue' o 'invalid'.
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

  -- Aviso a los amigos de la Liga que ya iban a la misma discoteca (si no voy en anónimo).
  if v_prev is distinct from p_venue and p_vis <> 'anon' then
    select coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) into v_name from public.profiles p where p.id = me;
    insert into public.notifications (profile_id, kind, title, body, href)
    select o.profile_id, 'system',
           left(v_name || ' también va a ' || v_venue, 120),
           'Os veis allí. Mira quién más va en Inicio.', '/panel#planes'
      from public.plans o
     where o.night = p_night and o.venue_id = p_venue and o.profile_id <> me
       and public.vy_league_mates(me, o.profile_id)
       and not exists (
         select 1 from public.blocks k
          where (k.owner_id = me and k.blocked_profile_id = o.profile_id)
             or (k.owner_id = o.profile_id and k.blocked_profile_id = me));
  end if;
  return 'ok';
end;
$$;

create or replace function public.set_plan_visibility(p_night date, p_vis text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.plans set visibility = p_vis
   where profile_id = auth.uid() and night = p_night and p_vis in ('anon', 'friends', 'all');
$$;

create or replace function public.clear_plan(p_night date)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.plans where profile_id = auth.uid() and night = p_night;
$$;

-- Discotecas con gente una noche en un radio (km, máx. 60): cuántos van y los nombres
-- de quienes lo permiten. Nadie bloqueado aparece ni cuenta.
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
             'name', coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle),
             'photo', p.photo_url,
             'handle', p.handle) order by pl.created_at)
           filter (where pl.profile_id <> auth.uid()
                     and (pl.visibility = 'all' or (pl.visibility = 'friends' and public.vy_league_mates(auth.uid(), pl.profile_id)))),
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

revoke execute on function public.set_plan(date, text, text) from public, anon;
revoke execute on function public.set_plan_visibility(date, text) from public, anon;
revoke execute on function public.clear_plan(date) from public, anon;
revoke execute on function public.night_venues(date, double precision, double precision, integer) from public, anon;
grant execute on function public.set_plan(date, text, text) to authenticated;
grant execute on function public.set_plan_visibility(date, text) to authenticated;
grant execute on function public.clear_plan(date) to authenticated;
grant execute on function public.night_venues(date, double precision, double precision, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- "Mi tarjeta" tiene su propio estilo, independiente del de la tarjeta pública.
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists pass_style jsonb not null default '{}'::jsonb;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_pass_style_size') then
    alter table public.profiles add constraint profiles_pass_style_size
      check (jsonb_typeof(pass_style) = 'object' and pg_column_size(pass_style) < 2048);
  end if;
end $$;

notify pgrst, 'reload schema';
