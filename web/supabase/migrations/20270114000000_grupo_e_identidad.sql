-- Vayro: saber quién es quién (foto obligatoria para salir con tu nombre, y su Instagram)
-- y el grupo de amigos con votación de dónde salís. Se puede ejecutar varias veces.
-- Requiere 20270113000000_gustos_en_salir.sql.

-- ---------------------------------------------------------------------------
-- 1. Quién va: con nombre solo si tiene foto (si no, sale con apodo), y con su @ de Instagram.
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
             'ig', case when (p.social->>'instagram') ~ '^[A-Za-z0-9._]{1,30}$' then p.social->>'instagram' end,
             'st', exists (select 1 from public.statuses s where s.profile_id = p.id and s.created_at > now() - interval '24 hours')) order by pl.created_at)
           filter (where pl.profile_id <> auth.uid()
                     and ((pl.visibility = 'all' and p.photo_url is not null and public.vy_goes(auth.uid(), p_night, v.id))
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
grant execute on function public.night_venues(date, double precision, double precision, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Tu grupo de amigos: cada uno vota a dónde salir cada noche.
-- ---------------------------------------------------------------------------
create table if not exists public.group_votes (
  league_id uuid not null references public.leagues (id) on delete cascade,
  night date not null,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  venue_id text not null references public.venues (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (league_id, night, profile_id)
);
alter table public.group_votes enable row level security;
revoke all on public.group_votes from anon, authenticated;

create or replace function public.group_vote(p_league uuid, p_night date, p_venue text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.league_members where league_id = p_league and profile_id = auth.uid()) then
    return 'invalid';
  end if;
  if p_night < current_date - 1 or p_night > current_date + 13 then
    return 'date';
  end if;
  if p_venue is null then
    delete from public.group_votes where league_id = p_league and night = p_night and profile_id = auth.uid();
    return 'ok';
  end if;
  if not exists (select 1 from public.venues where id = p_venue) then
    return 'venue';
  end if;
  insert into public.group_votes (league_id, night, profile_id, venue_id) values (p_league, p_night, auth.uid(), p_venue)
  on conflict (league_id, night, profile_id) do update set venue_id = excluded.venue_id, created_at = now();
  delete from public.group_votes where night < current_date - 7;
  return 'ok';
end;
$$;

-- La noche del grupo: cada miembro, a dónde va (si no va en incógnito) y qué ha votado.
create or replace function public.group_night(p_league uuid, p_night date)
returns table (profile_id uuid, name text, photo_url text, ig text, venue_id text, venue text, vote_id text, vote text, me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id,
         coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle),
         p.photo_url,
         case when (p.social->>'instagram') ~ '^[A-Za-z0-9._]{1,30}$' then p.social->>'instagram' end,
         case when pl.visibility in ('all', 'friends') or p.id = auth.uid() then v.id end,
         case when pl.visibility in ('all', 'friends') or p.id = auth.uid() then v.name end,
         gv.venue_id, vv.name,
         p.id = auth.uid()
    from public.league_members m
    join public.profiles p on p.id = m.profile_id
    left join public.plans pl on pl.profile_id = p.id and pl.night = p_night
    left join public.venues v on v.id = pl.venue_id
    left join public.group_votes gv on gv.league_id = m.league_id and gv.night = p_night and gv.profile_id = p.id
    left join public.venues vv on vv.id = gv.venue_id
   where m.league_id = p_league
     and exists (select 1 from public.league_members x where x.league_id = p_league and x.profile_id = auth.uid())
     and not public.vy_blocked(auth.uid(), p.id)
   order by p.id = auth.uid() desc, m.joined_at;
$$;

revoke execute on function public.group_vote(uuid, date, text) from public, anon;
revoke execute on function public.group_night(uuid, date) from public, anon;
grant execute on function public.group_vote(uuid, date, text) to authenticated;
grant execute on function public.group_night(uuid, date) to authenticated;

notify pgrst, 'reload schema';
