-- Vayro · tu grupo: «no salgo» visible, MVP de la noche y resumen que desaparece a las 48 horas.
-- Ejecutar DESPUÉS de 20270115000000_grupo_noche.sql. Se puede ejecutar entera en el SQL Editor. Es idempotente.

-- «Hoy» de fiesta en Canarias: la noche sigue siendo «hoy» hasta las 8 de la mañana.
create or replace function public.vy_party_today()
returns date
language sql
stable
set search_path = ''
as $$
  select ((now() at time zone 'Atlantic/Canary') - interval '8 hours')::date;
$$;

-- ---------------------------------------------------------------------------
-- 1. «No salgo»: una fila sin sitio. Salir con el grupo = fila con sitio.
-- ---------------------------------------------------------------------------
alter table public.group_votes alter column venue_id drop not null;

create or replace function public.vy_group_in(p_league uuid, p_night date, p uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p is not null
     and exists (select 1 from public.group_votes v where v.league_id = p_league and v.night = p_night and v.profile_id = p and v.venue_id is not null)
     and exists (select 1 from public.league_members m where m.league_id = p_league and m.profile_id = p);
$$;

-- Decir «no salgo» esa noche en todos tus grupos.
create or replace function public.group_decline(p_night date)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return 'invalid';
  end if;
  if p_night < current_date - 1 or p_night > current_date + 13 then
    return 'date';
  end if;
  insert into public.group_votes (league_id, night, profile_id, venue_id)
  select m.league_id, p_night, auth.uid(), null from public.league_members m where m.profile_id = auth.uid()
  on conflict (league_id, night, profile_id) do update set venue_id = null, created_at = now();
  return 'ok';
end;
$$;

drop function if exists public.group_night(uuid, date);
create function public.group_night(p_league uuid, p_night date)
returns table (profile_id uuid, name text, photo_url text, ig text, venue_id text, venue text, going boolean, declined boolean, me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id,
         coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle),
         p.photo_url,
         case when (p.social->>'instagram') ~ '^[A-Za-z0-9._]{1,30}$' then p.social->>'instagram' end,
         gv.venue_id, v.name,
         gv.venue_id is not null,
         gv.profile_id is not null and gv.venue_id is null,
         p.id = auth.uid()
    from public.league_members m
    join public.profiles p on p.id = m.profile_id
    left join public.group_votes gv on gv.league_id = m.league_id and gv.night = p_night and gv.profile_id = p.id
    left join public.venues v on v.id = gv.venue_id
   where m.league_id = p_league
     and exists (select 1 from public.league_members x where x.league_id = p_league and x.profile_id = auth.uid())
     and not public.vy_blocked(auth.uid(), p.id)
   order by p.id = auth.uid() desc, gv.created_at nulls last, m.joined_at;
$$;

create or replace function public.group_moment_tick()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n date := public.vy_party_today();
begin
  if auth.uid() is null then
    return;
  end if;
  insert into public.notifications (profile_id, kind, title, body, href)
  select gv.profile_id, 'reminder', 'Foto de grupo, ahora',
         'Tenéis 15 minutos: juntaos y sacad la foto de ' || l.name || '.',
         '/grupo?g=' || l.code || '&n=' || n::text || '&foto=1'
    from public.group_votes gv
    join public.leagues l on l.id = gv.league_id
   where gv.night = n and gv.venue_id is not null
     and gv.league_id in (select x.league_id from public.group_votes x where x.night = n and x.profile_id = auth.uid() and x.venue_id is not null)
     and now() between public.group_moment_at(gv.league_id, n) and public.group_moment_at(gv.league_id, n) + interval '15 minutes'
     and (select count(*) from public.group_votes y where y.league_id = gv.league_id and y.night = n and y.venue_id is not null) >= 2
  on conflict do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Chat y fotos: se pueden ver y escribir hasta 48 horas después de que acabe la noche
--    (la noche N acaba a las 8:00 del día N+1). Luego desaparecen.
-- ---------------------------------------------------------------------------
create or replace function public.group_post(p_league uuid, p_night date, p_body text, p_photo text, p_moment boolean)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  at timestamptz := public.group_moment_at(p_league, p_night);
  b text := btrim(coalesce(p_body, ''));
begin
  if not public.vy_group_in(p_league, p_night, auth.uid()) then
    return 'out';
  end if;
  if p_night < public.vy_party_today() - 2 or p_night > current_date + 7 then
    return 'date';
  end if;
  if char_length(b) > 1000 or (b = '' and p_photo is null) then
    return 'invalid';
  end if;
  if p_photo is not null and (p_photo not like p_league::text || '/' || p_night::text || '/%' or char_length(p_photo) > 200) then
    return 'invalid';
  end if;
  if coalesce(p_moment, false) and (p_photo is null or now() not between at and at + interval '15 minutes') then
    return 'late';
  end if;
  if (select count(*) from public.group_posts where league_id = p_league and night = p_night and profile_id = auth.uid()) >= 300 then
    return 'rate';
  end if;
  insert into public.group_posts (league_id, night, profile_id, body, photo_path, moment)
  values (p_league, p_night, auth.uid(), b, p_photo, coalesce(p_moment, false));
  return 'ok';
end;
$$;

create or replace function public.group_feed(p_league uuid, p_night date, p_after timestamptz default null)
returns table (id uuid, profile_id uuid, name text, avatar text, body text, photo_path text, moment boolean, created_at timestamptz, mine boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.profile_id,
         coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle),
         p.photo_url, g.body, g.photo_path, g.moment, g.created_at, g.profile_id = auth.uid()
    from public.group_posts g
    join public.profiles p on p.id = g.profile_id
   where g.league_id = p_league and g.night = p_night
     and p_night >= public.vy_party_today() - 2
     and public.vy_group_in(p_league, p_night, auth.uid())
     and (p_after is null or g.created_at > p_after)
     and not public.vy_blocked(auth.uid(), g.profile_id)
   order by g.created_at
   limit 400;
$$;

-- Resúmenes: las noches (aún no caducadas) en las que saliste con el grupo.
create or replace function public.group_memories(p_league uuid)
returns table (night date, people integer, posts integer, photos integer, cover text, venues text)
language sql
stable
security definer
set search_path = ''
as $$
  select v.night,
         (select count(*)::int from public.group_votes x where x.league_id = p_league and x.night = v.night and x.venue_id is not null),
         (select count(*)::int from public.group_posts g where g.league_id = p_league and g.night = v.night),
         (select count(*)::int from public.group_posts g where g.league_id = p_league and g.night = v.night and g.photo_path is not null),
         (select g.photo_path from public.group_posts g where g.league_id = p_league and g.night = v.night and g.photo_path is not null
           order by g.moment desc, g.created_at desc limit 1),
         (select string_agg(distinct vn.name, ' · ') from public.group_votes x join public.venues vn on vn.id = x.venue_id
           where x.league_id = p_league and x.night = v.night)
    from public.group_votes v
   where v.league_id = p_league and v.profile_id = auth.uid() and v.venue_id is not null
     and v.night >= public.vy_party_today() - 2
     and exists (select 1 from public.league_members m where m.league_id = p_league and m.profile_id = auth.uid())
   order by v.night desc
   limit 10;
$$;

-- ---------------------------------------------------------------------------
-- 3. MVP de la noche: cuando acaba la noche, los que salieron votan a uno de los demás.
-- ---------------------------------------------------------------------------
create table if not exists public.group_mvp (
  league_id uuid not null references public.leagues (id) on delete cascade,
  night date not null,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (league_id, night, voter_id),
  check (voter_id <> candidate_id)
);
alter table public.group_mvp enable row level security;
revoke all on public.group_mvp from anon, authenticated;

create or replace function public.group_mvp_vote(p_league uuid, p_night date, p_candidate uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.vy_group_in(p_league, p_night, auth.uid()) then
    return 'out';
  end if;
  if p_night >= public.vy_party_today() then
    return 'early';
  end if;
  if p_night < public.vy_party_today() - 2 then
    return 'date';
  end if;
  if p_candidate is null then
    delete from public.group_mvp where league_id = p_league and night = p_night and voter_id = auth.uid();
    return 'ok';
  end if;
  if p_candidate = auth.uid() then
    return 'self';
  end if;
  if not public.vy_group_in(p_league, p_night, p_candidate) then
    return 'invalid';
  end if;
  insert into public.group_mvp (league_id, night, voter_id, candidate_id) values (p_league, p_night, auth.uid(), p_candidate)
  on conflict (league_id, night, voter_id) do update set candidate_id = excluded.candidate_id, created_at = now();
  return 'ok';
end;
$$;

create or replace function public.group_mvp_results(p_league uuid, p_night date)
returns table (candidate_id uuid, votes integer, mine boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select m.candidate_id, count(*)::int, bool_or(m.voter_id = auth.uid())
    from public.group_mvp m
   where m.league_id = p_league and m.night = p_night
     and public.vy_group_in(p_league, p_night, auth.uid())
   group by m.candidate_id
   order by count(*) desc;
$$;

revoke execute on function public.vy_party_today() from public, anon;
revoke execute on function public.vy_group_in(uuid, date, uuid) from public, anon, authenticated;
revoke execute on function public.group_decline(date) from public, anon;
revoke execute on function public.group_night(uuid, date) from public, anon;
revoke execute on function public.group_moment_tick() from public, anon;
revoke execute on function public.group_post(uuid, date, text, text, boolean) from public, anon;
revoke execute on function public.group_feed(uuid, date, timestamptz) from public, anon;
revoke execute on function public.group_memories(uuid) from public, anon;
revoke execute on function public.group_mvp_vote(uuid, date, uuid) from public, anon;
revoke execute on function public.group_mvp_results(uuid, date) from public, anon;
grant execute on function public.vy_party_today() to authenticated;
grant execute on function public.group_decline(date) to authenticated;
grant execute on function public.group_night(uuid, date) to authenticated;
grant execute on function public.group_moment_tick() to authenticated;
grant execute on function public.group_post(uuid, date, text, text, boolean) to authenticated;
grant execute on function public.group_feed(uuid, date, timestamptz) to authenticated;
grant execute on function public.group_memories(uuid) to authenticated;
grant execute on function public.group_mvp_vote(uuid, date, uuid) to authenticated;
grant execute on function public.group_mvp_results(uuid, date) to authenticated;

notify pgrst, 'reload schema';
