-- Vayro · Salir en Gran Canaria, "os gustáis" y chat de 3 horas.
-- Se puede ejecutar entera en el SQL Editor. Es idempotente.
-- Necesita haber ejecutado antes 20270107000000_discotecas_y_pase.sql.

-- ---------------------------------------------------------------------------
-- 1. Discotecas: tipo (para añadir bares más adelante), zona, datos y hueco para
--    promociones (RRPP / discotecas destacadas en el futuro).
-- ---------------------------------------------------------------------------
alter table public.venues add column if not exists kind text not null default 'disco';
alter table public.venues add column if not exists zone text not null default '';
alter table public.venues add column if not exists tags jsonb not null default '{}'::jsonb;
alter table public.venues add column if not exists featured boolean not null default false;
alter table public.venues add column if not exists promo text not null default '';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'venues_kind_check') then
    alter table public.venues add constraint venues_kind_check check (kind in ('disco', 'bar', 'pub', 'fiesta'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'venues_promo_len') then
    alter table public.venues add constraint venues_promo_len check (char_length(promo) <= 140);
  end if;
end $$;

-- Discotecas de Gran Canaria (OpenStreetMap). Se pueden volver a ejecutar sin duplicar.
insert into public.venues (id, name, lat, lng, kind, zone, tags) values
  ('osm:n435545280', 'Sala Nasdaq', 28.1297, -15.4506, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n436440053', 'Terraza Johnnie Walker', 28.1233, -15.4248, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n436700948', 'Salsoteca La Pequeña Habana', 28.1368, -15.4355, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n442399535', 'Terraza Budweiser', 28.1232, -15.4249, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n1705503294', 'Disco Boney M.', 27.7551, -15.5784, 'disco', 'sur', '{}'::jsonb),
  ('osm:n4254556105', 'The Paper Club', 28.1026, -15.4158, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n4349824566', 'Paraninfo Generación X', 28.1085, -15.4194, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n4747591011', 'Claudine', 27.7635, -15.5736, 'disco', 'sur', '{}'::jsonb),
  ('osm:n5191880183', 'Cuba Mía Disco', 28.1399, -15.4319, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n5191880204', 'Latin Palace', 28.1389, -15.4327, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n5233366558', 'Coco Bongo', 28.1342, -15.4359, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n5233366567', 'La Divina', 28.1342, -15.4362, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n5254458166', 'Buganvilla Rock', 28.1351, -15.4395, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n5633595733', 'Red Diamond', 27.7632, -15.5761, 'disco', 'sur', '{}'::jsonb),
  ('osm:n5764600559', 'Cruise Bar', 27.7577, -15.5769, 'disco', 'sur', '{"web":"http://www.cruisebaryumbo.com","horario":"Mo-Su 22:00-04:00"}'::jsonb),
  ('osm:n5764611553', 'Mantrix', 27.7591, -15.5782, 'disco', 'sur', '{"web":"http://www.mantrixyumbo.com"}'::jsonb),
  ('osm:n6750132968', 'Chez Funny Boy''s', 27.7577, -15.5771, 'disco', 'sur', '{}'::jsonb),
  ('osm:n6750581727', 'Tubos', 27.7588, -15.5781, 'disco', 'sur', '{}'::jsonb),
  ('osm:n6760605218', 'Chester', 27.7392, -15.6006, 'disco', 'sur', '{}'::jsonb),
  ('osm:n6760725491', 'Tango', 27.7892, -15.7091, 'disco', 'mogan', '{}'::jsonb),
  ('osm:n6760725727', 'Joker', 27.7911, -15.7083, 'disco', 'mogan', '{}'::jsonb),
  ('osm:n7099233485', 'El Altar', 28.1363, -15.4296, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n7856894631', 'la guinda ii', 27.8454, -15.4455, 'disco', 'este', '{}'::jsonb),
  ('osm:n10163855017', 'Savana', 28.1413, -15.4266, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n11233347951', 'Discoteca Cirius', 28.1447, -15.6529, 'disco', 'norte', '{"horario":"Fr,Sa 23:00-06:00"}'::jsonb),
  ('osm:n12170814301', 'Kaótico Alternative Disco Bar', 28.1398, -15.432, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n12736554401', 'Bravia', 28.1362, -15.4296, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n13296596202', 'Moma Club', 28.1399, -15.4358, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n13296596205', '¡Hola! Canteras Club', 28.1368, -15.4378, 'disco', 'lpa', '{}'::jsonb),
  ('osm:n13883424401', 'Terry''s Show Bar', 27.7577, -15.5767, 'disco', 'sur', '{}'::jsonb),
  ('osm:n13883935605', 'Noxon', 27.7579, -15.576, 'disco', 'sur', '{}'::jsonb),
  ('osm:n14457939493', 'La biblioteca', 28.1019, -15.4145, 'disco', 'lpa', '{}'::jsonb),
  ('osm:w497173251', 'Discoteka La Bamba', 27.8162, -15.7525, 'disco', 'mogan', '{}'::jsonb),
  ('osm:n1705503296', 'Dukes Music Club', 27.7497, -15.577, 'disco', 'sur', '{}'::jsonb),
  ('osm:n2712291613', 'REDS Club', 27.7563, -15.5792, 'disco', 'sur', '{"web":"https://www.redsclub.es/","horario":"21:00-04:00"}'::jsonb),
  ('osm:n7454689320', 'UVE - Night Club', 28.1449, -15.655, 'disco', 'norte', '{}'::jsonb),
  ('osm:n13462316264', 'Mizu Club', 28.138, -15.4312, 'disco', 'lpa', '{}'::jsonb)
on conflict (id) do update set name = excluded.name, lat = excluded.lat, lng = excluded.lng, zone = excluded.zone, tags = excluded.tags;

-- Planes por noche en toda la isla (solo números, sin nombres): para la semana y lo más top.
create or replace function public.island_nights(p_from date, p_to date)
returns table (night date, venue_id text, people integer)
language sql
stable
security definer
set search_path = ''
as $$
  select pl.night, pl.venue_id, count(*)::int
    from public.plans pl
   where pl.night between p_from and least(p_to, p_from + 13)
     and auth.uid() is not null
   group by pl.night, pl.venue_id;
$$;

-- Mis amigos de la Liga que han dicho dónde salen esta semana (si no van en anónimo).
create or replace function public.friends_week(p_from date, p_to date)
returns table (profile_id uuid, name text, photo_url text, night date, venue_id text, venue text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle), p.photo_url, pl.night, v.id, v.name
    from public.plans pl
    join public.venues v on v.id = pl.venue_id
    join public.profiles p on p.id = pl.profile_id
   where pl.night between p_from and least(p_to, p_from + 13)
     and pl.profile_id <> auth.uid()
     and pl.visibility in ('all', 'friends')
     and public.vy_league_mates(auth.uid(), pl.profile_id)
     and not exists (
       select 1 from public.blocks k
        where (k.owner_id = auth.uid() and k.blocked_profile_id = pl.profile_id)
           or (k.owner_id = pl.profile_id and k.blocked_profile_id = auth.uid()))
   order by pl.night, v.name;
$$;

revoke execute on function public.island_nights(date, date) from public, anon;
revoke execute on function public.friends_week(date, date) from public, anon;
grant execute on function public.island_nights(date, date) to authenticated;
grant execute on function public.friends_week(date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Chat de 3 horas. Si los dos os dais ❤️, el chat se queda para siempre.
-- ---------------------------------------------------------------------------
alter table public.chats add column if not exists kept boolean not null default false;

-- ¿Nos gustamos los dos?
create or replace function public.vy_mutual(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.interests where from_id = a and to_id = b)
     and exists (select 1 from public.interests where from_id = b and to_id = a);
$$;
revoke execute on function public.vy_mutual(uuid, uuid) from public, anon, authenticated;

-- Guarda el chat de una pareja que se gusta (deja de caducar).
create or replace function public.vy_keep_chat(a uuid, b uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.chats set kept = true, expires_at = null
   where a_id = least(a, b) and b_id = greatest(a, b)
     and (expires_at is null or expires_at > now());
$$;
revoke execute on function public.vy_keep_chat(uuid, uuid) from public, anon, authenticated;

-- Dar ❤️. Devuelve true si es mutuo ("os gustáis").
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
  cid uuid;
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
  if added = 0 then
    if mutual then perform public.vy_keep_chat(me, p_to); end if;
    return mutual;
  end if;

  if mutual then
    perform public.vy_keep_chat(me, p_to);
    select id into cid from public.chats where a_id = least(me, p_to) and b_id = greatest(me, p_to);
    select coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) into my_name from public.profiles p where p.id = me;
    select coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) into their_name from public.profiles p where p.id = p_to;
    insert into public.notifications (profile_id, kind, title, body, href)
    values
      (me, 'mutual', 'Tú y ' || their_name || ' os gustáis 💘', 'Vuestro chat ya no se borra. Escríbele.', coalesce('/chats/' || cid, '/contactos?mutuo=1')),
      (p_to, 'mutual', 'Tú y ' || my_name || ' os gustáis 💘', 'Vuestro chat ya no se borra. Escríbele.', coalesce('/chats/' || cid, '/contactos?mutuo=1'));
  end if;
  return mutual;
end;
$$;

-- Quitar mi ❤️ (el chat guardado se queda guardado).
create or replace function public.unmark_interest(p_to uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.interests where from_id = auth.uid() and to_id = p_to;
$$;

-- Mis ❤️ y los mutuos, para pintar los corazones.
create or replace function public.my_likes()
returns table (profile_id uuid, mutual boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select i.to_id, exists (select 1 from public.interests j where j.from_id = i.to_id and j.to_id = i.from_id)
    from public.interests i
   where i.from_id = auth.uid();
$$;

revoke execute on function public.mark_interest(uuid) from public, anon;
revoke execute on function public.unmark_interest(uuid) from public, anon;
revoke execute on function public.my_likes() from public, anon;
grant execute on function public.mark_interest(uuid) to authenticated;
grant execute on function public.unmark_interest(uuid) to authenticated;
grant execute on function public.my_likes() to authenticated;

-- Enviar un mensaje. El primero abre el chat: 3 horas exactas (o para siempre si os gustáis).
create or replace function public.chat_send(p_chat uuid, p_body text, p_photo text default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  c public.chats;
  other uuid;
  mid uuid;
  my_name text;
  keep boolean;
begin
  select * into c from public.chats where id = p_chat for update;
  if c.id is null or me not in (c.a_id, c.b_id) then raise exception 'not_found'; end if;
  other := case when me = c.a_id then c.b_id else c.a_id end;
  if not public.vy_connected(me, other) then raise exception 'not_connected'; end if;
  if c.expires_at is not null and c.expires_at <= now() then raise exception 'closed'; end if;
  if coalesce(btrim(p_body), '') = '' and p_photo is null then raise exception 'empty'; end if;
  if p_photo is not null and p_photo not like p_chat::text || '/%' then raise exception 'invalid'; end if;
  if (select count(*) from public.chat_messages where chat_id = p_chat and sender_id = me and created_at > now() - interval '1 minute') >= 30 then raise exception 'rate_limited'; end if;

  if c.opened_at is null then
    keep := c.kept or public.vy_mutual(me, other);
    update public.chats
       set opened_at = now(),
           expires_at = case when keep then null else now() + interval '3 hours' end,
           kept = keep
     where id = p_chat;
    select coalesce(nullif(split_part(display_name, ' ', 1), ''), handle) into my_name from public.profiles where id = me;
    insert into public.notifications (profile_id, kind, title, body, href)
    values (other, 'system', my_name || ' te ha escrito',
            case when keep then 'Os gustáis: este chat no se borra.' else 'Tenéis 3 horas antes de que el chat se borre. Si os dais ❤️ los dos, se queda.' end,
            '/chats/' || p_chat);
  end if;
  insert into public.chat_messages (chat_id, sender_id, body, photo_path) values (p_chat, me, left(coalesce(btrim(p_body), ''), 1000), p_photo) returning id into mid;
  return mid;
end;
$$;

notify pgrst, 'reload schema';
