-- Vayro · tu grupo: vídeos en el chat de la noche (y en el resumen) y avisos de mensajes nuevos.
-- Ejecutar DESPUÉS de 20270117000000_grupo_nombre_foto.sql. Es idempotente.

-- ---------------------------------------------------------------------------
-- 1. Vídeos: el mismo bucket privado, ahora también con vídeo (hasta 50 MB).
--    El navegador sube el vídeo con una URL firmada de un solo uso que da el servidor.
-- ---------------------------------------------------------------------------
alter table public.group_posts add column if not exists video boolean not null default false;

update storage.buckets
   set file_size_limit = 52428800,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm']
 where id = 'grupo';

-- ---------------------------------------------------------------------------
-- 2. Enviar: foto o vídeo, y aviso a los demás que salen esa noche (al que escribe, no).
--    Un solo aviso por grupo y noche para cada uno: el nuevo sustituye al anterior.
-- ---------------------------------------------------------------------------
drop function if exists public.group_post(uuid, date, text, text, boolean);

create or replace function public.group_post(p_league uuid, p_night date, p_body text, p_photo text, p_moment boolean, p_video boolean default false)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  at timestamptz := public.group_moment_at(p_league, p_night);
  b text := btrim(coalesce(p_body, ''));
  vid boolean := coalesce(p_video, false) and p_photo is not null;
  who text;
  lname text;
  lcode text;
  link text;
  msg text;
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
  if coalesce(p_moment, false) and (p_photo is null or vid or now() not between at and at + interval '15 minutes') then
    return 'late';
  end if;
  if (select count(*) from public.group_posts where league_id = p_league and night = p_night and profile_id = auth.uid()) >= 300 then
    return 'rate';
  end if;
  insert into public.group_posts (league_id, night, profile_id, body, photo_path, moment, video)
  values (p_league, p_night, auth.uid(), b, p_photo, coalesce(p_moment, false), vid);

  -- Aviso a los demás participantes de esa noche.
  select coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) into who from public.profiles p where p.id = auth.uid();
  select l.name, l.code into lname, lcode from public.leagues l where l.id = p_league;
  link := '/grupo?g=' || lcode || '&n=' || p_night::text || '&chat=1';
  msg := coalesce(who, 'Alguien') || ': ' || case
    when b <> '' then left(b, 200)
    when vid then 'ha mandado un vídeo'
    else 'ha mandado una foto'
  end;
  delete from public.notifications n
   where n.kind = 'reminder' and n.href = link
     and n.profile_id in (select gv.profile_id from public.group_votes gv where gv.league_id = p_league and gv.night = p_night);
  insert into public.notifications (profile_id, kind, title, body, href)
  select gv.profile_id, 'reminder', left(coalesce(lname, 'Tu grupo'), 120), left(msg, 300), link
    from public.group_votes gv
   where gv.league_id = p_league and gv.night = p_night and gv.venue_id is not null
     and gv.profile_id <> auth.uid()
     and not public.vy_blocked(gv.profile_id, auth.uid())
  on conflict do nothing;
  return 'ok';
end;
$$;

-- Al abrir el chat, sus avisos quedan leídos.
create or replace function public.group_chat_seen(p_league uuid, p_night date)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.notifications n
     set read_at = now()
   where n.profile_id = auth.uid() and n.kind = 'reminder' and n.read_at is null
     and n.href = '/grupo?g=' || (select l.code from public.leagues l where l.id = p_league) || '&n=' || p_night::text || '&chat=1';
$$;

-- ---------------------------------------------------------------------------
-- 3. El chat y los resúmenes saben qué es vídeo.
-- ---------------------------------------------------------------------------
drop function if exists public.group_feed(uuid, date, timestamptz);
create or replace function public.group_feed(p_league uuid, p_night date, p_after timestamptz default null)
returns table (id uuid, profile_id uuid, name text, avatar text, body text, photo_path text, moment boolean, created_at timestamptz, mine boolean, video boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.profile_id,
         coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle),
         p.photo_url, g.body, g.photo_path, g.moment, g.created_at, g.profile_id = auth.uid(), g.video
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

-- La portada del resumen es una foto si la hay (si no, el primer vídeo).
drop function if exists public.group_memories(uuid);
create or replace function public.group_memories(p_league uuid)
returns table (night date, people integer, posts integer, photos integer, cover text, venues text, cover_video boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select v.night,
         (select count(*)::int from public.group_votes x where x.league_id = p_league and x.night = v.night and x.venue_id is not null),
         (select count(*)::int from public.group_posts g where g.league_id = p_league and g.night = v.night),
         (select count(*)::int from public.group_posts g where g.league_id = p_league and g.night = v.night and g.photo_path is not null),
         c.photo_path,
         (select string_agg(distinct vn.name, ' · ') from public.group_votes x join public.venues vn on vn.id = x.venue_id
           where x.league_id = p_league and x.night = v.night),
         coalesce(c.video, false)
    from public.group_votes v
    left join lateral (
      select g.photo_path, g.video from public.group_posts g
       where g.league_id = p_league and g.night = v.night and g.photo_path is not null
       order by g.video, g.moment desc, g.created_at desc limit 1
    ) c on true
   where v.league_id = p_league and v.profile_id = auth.uid() and v.venue_id is not null
     and v.night >= public.vy_party_today() - 2
     and exists (select 1 from public.league_members m where m.league_id = p_league and m.profile_id = auth.uid())
   order by v.night desc
   limit 10;
$$;

revoke execute on function public.group_post(uuid, date, text, text, boolean, boolean) from public, anon;
revoke execute on function public.group_chat_seen(uuid, date) from public, anon;
revoke execute on function public.group_feed(uuid, date, timestamptz) from public, anon;
revoke execute on function public.group_memories(uuid) from public, anon;
grant execute on function public.group_post(uuid, date, text, text, boolean, boolean) to authenticated;
grant execute on function public.group_chat_seen(uuid, date) to authenticated;
grant execute on function public.group_feed(uuid, date, timestamptz) to authenticated;
grant execute on function public.group_memories(uuid) to authenticated;

notify pgrst, 'reload schema';
