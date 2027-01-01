-- Vayro · la noche del grupo: quién sale y a dónde, chat y fotos solo para los que salen,
-- foto de grupo sorpresa a una hora al azar y recuerdos de cada noche.
-- Se puede ejecutar entera en el SQL Editor. Es idempotente.

-- ---------------------------------------------------------------------------
-- 1. «Salgo y voy a X». Ya no se borran los votos antiguos: son la lista de quién salió cada noche
--    y deciden quién ve el chat y las fotos de esa noche (también después, como recuerdo).
-- ---------------------------------------------------------------------------
create index if not exists group_votes_night_profile on public.group_votes (night, profile_id);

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
  return 'ok';
end;
$$;

-- ¿Sale esa persona con el grupo esa noche? (y sigue en el grupo)
create or replace function public.vy_group_in(p_league uuid, p_night date, p uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p is not null
     and exists (select 1 from public.group_votes v where v.league_id = p_league and v.night = p_night and v.profile_id = p)
     and exists (select 1 from public.league_members m where m.league_id = p_league and m.profile_id = p);
$$;

-- La noche del grupo: cada miembro y, si ha dicho que sale, a dónde va.
drop function if exists public.group_night(uuid, date);
create function public.group_night(p_league uuid, p_night date)
returns table (profile_id uuid, name text, photo_url text, ig text, venue_id text, venue text, going boolean, me boolean)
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
         gv.profile_id is not null,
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

-- ---------------------------------------------------------------------------
-- 2. Foto de grupo sorpresa: cada grupo y noche tiene su hora, al azar entre las 00:00 y las 03:00
--    (hora de Canarias). Nadie la puede consultar antes de que llegue.
-- ---------------------------------------------------------------------------
create or replace function public.group_moment_at(p_league uuid, p_night date)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select ((p_night + 1)::timestamp
          + make_interval(mins => (((hashtext(p_league::text || ':' || p_night::text)::bigint % 180) + 180) % 180)::int))
         at time zone 'Atlantic/Canary';
$$;
revoke execute on function public.group_moment_at(uuid, date) from public, anon, authenticated;

-- Lo que puede saber quien sale: si está dentro y, si ya ha llegado, la hora de la foto.
create or replace function public.group_state(p_league uuid, p_night date)
returns table (joined boolean, moment_at timestamptz, moment_open boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with t as (select public.group_moment_at(p_league, p_night) as at)
  select public.vy_group_in(p_league, p_night, auth.uid()),
         case when now() >= t.at then t.at end,
         now() between t.at and t.at + interval '15 minutes'
    from t
   where exists (select 1 from public.league_members m where m.league_id = p_league and m.profile_id = auth.uid());
$$;

-- Al llegar la hora, aviso a todos los que salen esa noche (una vez por persona). Lo dispara
-- la web de cualquiera de ellos al consultar lo nuevo.
create unique index if not exists notifications_group_moment on public.notifications (profile_id, href)
  where kind = 'reminder' and href like '/grupo?%';

create or replace function public.group_moment_tick()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n date := ((now() at time zone 'Atlantic/Canary') - interval '8 hours')::date;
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
   where gv.night = n
     and gv.league_id in (select x.league_id from public.group_votes x where x.night = n and x.profile_id = auth.uid())
     and now() between public.group_moment_at(gv.league_id, n) and public.group_moment_at(gv.league_id, n) + interval '15 minutes'
     and (select count(*) from public.group_votes y where y.league_id = gv.league_id and y.night = n) >= 2
  on conflict do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Chat y fotos de la noche. Solo los que han dicho que salen lo ven y escriben.
--    Las fotos van a un bucket privado; el servidor las sube y firma URLs temporales.
-- ---------------------------------------------------------------------------
create table if not exists public.group_posts (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  night date not null,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 1000),
  photo_path text check (photo_path is null or char_length(photo_path) <= 200),
  moment boolean not null default false,
  created_at timestamptz not null default now(),
  check (body <> '' or photo_path is not null)
);
create index if not exists group_posts_night on public.group_posts (league_id, night, created_at);
alter table public.group_posts enable row level security;
revoke all on public.group_posts from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('grupo', 'grupo', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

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
  if p_night < current_date - 3 or p_night > current_date + 7 then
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
     and public.vy_group_in(p_league, p_night, auth.uid())
     and (p_after is null or g.created_at > p_after)
     and not public.vy_blocked(auth.uid(), g.profile_id)
   order by g.created_at
   limit 400;
$$;

create or replace function public.group_post_delete(p_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  path text;
begin
  delete from public.group_posts where id = p_id and profile_id = auth.uid() returning coalesce(photo_path, '') into path;
  return path; -- null si no era tuyo; '' si no tenía foto
end;
$$;

-- Recuerdos: las noches en las que saliste con el grupo, con su foto de portada.
create or replace function public.group_memories(p_league uuid)
returns table (night date, people integer, posts integer, photos integer, cover text, venues text)
language sql
stable
security definer
set search_path = ''
as $$
  select v.night,
         (select count(*)::int from public.group_votes x where x.league_id = p_league and x.night = v.night),
         (select count(*)::int from public.group_posts g where g.league_id = p_league and g.night = v.night),
         (select count(*)::int from public.group_posts g where g.league_id = p_league and g.night = v.night and g.photo_path is not null),
         (select g.photo_path from public.group_posts g where g.league_id = p_league and g.night = v.night and g.photo_path is not null
           order by g.moment desc, g.created_at desc limit 1),
         (select string_agg(distinct vn.name, ' · ') from public.group_votes x join public.venues vn on vn.id = x.venue_id
           where x.league_id = p_league and x.night = v.night)
    from public.group_votes v
   where v.league_id = p_league and v.profile_id = auth.uid()
     and exists (select 1 from public.league_members m where m.league_id = p_league and m.profile_id = auth.uid())
   order by v.night desc
   limit 60;
$$;

revoke execute on function public.group_vote(uuid, date, text) from public, anon;
revoke execute on function public.vy_group_in(uuid, date, uuid) from public, anon, authenticated;
revoke execute on function public.group_night(uuid, date) from public, anon;
revoke execute on function public.group_state(uuid, date) from public, anon;
revoke execute on function public.group_moment_tick() from public, anon;
revoke execute on function public.group_post(uuid, date, text, text, boolean) from public, anon;
revoke execute on function public.group_feed(uuid, date, timestamptz) from public, anon;
revoke execute on function public.group_post_delete(uuid) from public, anon;
revoke execute on function public.group_memories(uuid) from public, anon;
grant execute on function public.group_vote(uuid, date, text) to authenticated;
grant execute on function public.group_night(uuid, date) to authenticated;
grant execute on function public.group_state(uuid, date) to authenticated;
grant execute on function public.group_moment_tick() to authenticated;
grant execute on function public.group_post(uuid, date, text, text, boolean) to authenticated;
grant execute on function public.group_feed(uuid, date, timestamptz) to authenticated;
grant execute on function public.group_post_delete(uuid) to authenticated;
grant execute on function public.group_memories(uuid) to authenticated;

notify pgrst, 'reload schema';
