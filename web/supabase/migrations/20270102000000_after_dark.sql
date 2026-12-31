-- Vayro · AFTER DARK (juego de cartas entre conexiones), recuerdos (SNAP), chat de la noche y administración.
-- Se puede ejecutar entera en el SQL Editor. Es idempotente.
-- Toda la lógica de las partidas vive aquí: el reparto, la revelación y los retos los decide el servidor.

-- ---------------------------------------------------------------------------
-- Administradores
-- ---------------------------------------------------------------------------
create table if not exists public.admins (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
drop policy if exists "admins: me veo" on public.admins;
create policy "admins: me veo" on public.admins for select to authenticated using (profile_id = (select auth.uid()));

-- ¿Estamos conectados los dos? (cada uno tiene al otro en su agenda: intercambio mutuo completado)
create or replace function public.vy_connected(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.contacts where owner_id = a and linked_profile_id = b)
     and exists (select 1 from public.contacts where owner_id = b and linked_profile_id = a)
     and not exists (select 1 from public.blocks where (owner_id = a and blocked_profile_id = b) or (owner_id = b and blocked_profile_id = a));
$$;
create or replace function public.vy_connected_with(p_other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.vy_connected(auth.uid(), p_other);
$$;

-- Los avisos aceptan también los del chat.
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('request', 'accepted', 'mutual', 'play', 'memory', 'achievement', 'reminder', 'system', 'chat'));

-- ---------------------------------------------------------------------------
-- Contenido del juego: barajas, familias, rarezas, cartas y retos (editable desde /admin)
-- ---------------------------------------------------------------------------
create table if not exists public.ad_decks (
  id text primary key check (id ~ '^[a-z0-9-]{2,30}$'),
  name text not null,
  tagline text not null default '',
  active boolean not null default true
);
create table if not exists public.ad_families (
  id text primary key check (id ~ '^[a-z0-9-]{2,30}$'),
  deck_id text not null references public.ad_decks (id) on delete cascade,
  name text not null,
  tagline text not null default '',
  sort int not null default 0
);
create table if not exists public.ad_rarities (
  id text primary key check (id in ('normal', 'especial', 'rara', 'limitada')),
  label text not null,
  weight int not null check (weight between 0 and 1000)
);
create table if not exists public.ad_cards (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  deck_id text not null references public.ad_decks (id) on delete cascade,
  family_id text not null references public.ad_families (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  subtitle text not null default '' check (char_length(subtitle) <= 80),
  glyph text not null default '✦' check (char_length(glyph) <= 4),
  rarity text not null default 'normal' references public.ad_rarities (id),
  active boolean not null default true,
  sort int not null default 0
);
-- kind: 'solo' (pregunta propia de la carta), 'match' (se desbloquea si coincidís en esa carta),
-- 'combo' (para dos cartas distintas: según el par de familias).
create table if not exists public.ad_challenges (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('solo', 'match', 'combo')),
  card_id text references public.ad_cards (id) on delete cascade,
  family_a text references public.ad_families (id) on delete cascade,
  family_b text references public.ad_families (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 80),
  body text not null check (char_length(body) between 4 and 400),
  category text not null default '' check (char_length(category) <= 30),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((kind in ('solo', 'match') and card_id is not null) or (kind = 'combo' and family_a is not null and family_b is not null and family_a <= family_b))
);
create index if not exists ad_challenges_card on public.ad_challenges (card_id, kind) where active;
create index if not exists ad_challenges_combo on public.ad_challenges (family_a, family_b) where active and kind = 'combo';

alter table public.ad_decks enable row level security;
alter table public.ad_families enable row level security;
alter table public.ad_rarities enable row level security;
alter table public.ad_cards enable row level security;
alter table public.ad_challenges enable row level security;
-- La baraja es pública para usuarios (qué carta te toca, no).
drop policy if exists "ad_decks: leer" on public.ad_decks;
create policy "ad_decks: leer" on public.ad_decks for select to authenticated using (true);
drop policy if exists "ad_families: leer" on public.ad_families;
create policy "ad_families: leer" on public.ad_families for select to authenticated using (true);
drop policy if exists "ad_rarities: leer" on public.ad_rarities;
create policy "ad_rarities: leer" on public.ad_rarities for select to authenticated using (true);
drop policy if exists "ad_cards: leer" on public.ad_cards;
create policy "ad_cards: leer" on public.ad_cards for select to authenticated using (true);
-- Los retos no se leen directamente: llegan con la partida.

-- ---------------------------------------------------------------------------
-- Partidas. Preparadas para 2 o más jugadores; la primera versión crea partidas de dos.
-- ---------------------------------------------------------------------------
create table if not exists public.ad_games (
  id uuid primary key default gen_random_uuid(),
  deck_id text not null references public.ad_decks (id),
  created_by uuid references public.profiles (id) on delete set null,
  status text not null default 'invited' check (status in ('invited', 'declined', 'ready', 'revealed', 'done', 'cancelled')),
  is_match boolean,
  challenge_id uuid references public.ad_challenges (id) on delete set null,
  used uuid[] not null default '{}',
  changes int not null default 0,
  skips int not null default 0,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  revealed_at timestamptz,
  finished_at timestamptz
);
create table if not exists public.ad_players (
  game_id uuid not null references public.ad_games (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  card_id text references public.ad_cards (id) on delete set null,
  accepted boolean not null default false,
  ready boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (game_id, profile_id)
);
create index if not exists ad_players_profile on public.ad_players (profile_id);
alter table public.ad_games enable row level security;
alter table public.ad_players enable row level security;
-- Sin políticas: se accede solo con las funciones de abajo, que esconden las cartas hasta la revelación.

-- Carta al azar ponderada por rareza (Efraimidis–Spirakis).
create or replace function public.ad_draw(p_deck text)
returns text language sql volatile security definer set search_path = '' as $$
  select c.id from public.ad_cards c join public.ad_rarities r on r.id = c.rarity
   where c.deck_id = p_deck and c.active and r.weight > 0
   order by -ln(1 - random()) / r.weight
   limit 1;
$$;

-- Elige el reto de la partida según coincidencia o combinación. Prefiere retos aún no usados en esa partida.
create or replace function public.ad_pick(p_game uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  g public.ad_games;
  c1 text; c2 text; f1 text; f2 text;
  ch uuid;
begin
  select * into g from public.ad_games where id = p_game;
  select p.card_id, c.family_id into c1, f1 from public.ad_players p join public.ad_cards c on c.id = p.card_id where p.game_id = p_game order by p.joined_at, p.profile_id limit 1;
  select p.card_id, c.family_id into c2, f2 from public.ad_players p join public.ad_cards c on c.id = p.card_id where p.game_id = p_game order by p.joined_at, p.profile_id offset 1 limit 1;
  if g.is_match then
    select id into ch from public.ad_challenges where active and kind = 'match' and card_id = c1
     order by (id = any (g.used)), random() limit 1;
  end if;
  if ch is null then
    select id into ch from public.ad_challenges where active and kind = 'combo' and family_a = least(f1, f2) and family_b = greatest(f1, f2)
     order by (id = any (g.used)), random() limit 1;
  end if;
  if ch is null then
    select id into ch from public.ad_challenges where active and kind = 'combo' order by (id = any (g.used)), random() limit 1;
  end if;
  return ch;
end;
$$;

-- Invitar a jugar. Solo a una conexión mutua; si ya hay una partida abierta entre los dos, devuelve esa.
create or replace function public.ad_invite(p_to uuid, p_deck text default 'after-dark')
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  gid uuid;
  my_name text;
begin
  if me is null or p_to is null or p_to = me then raise exception 'invalid'; end if;
  if not public.vy_connected(me, p_to) then raise exception 'not_connected'; end if;
  select g.id into gid from public.ad_games g
    join public.ad_players a on a.game_id = g.id and a.profile_id = me
    join public.ad_players b on b.game_id = g.id and b.profile_id = p_to
   where g.status in ('invited', 'ready', 'revealed') and g.created_at > now() - interval '12 hours'
   order by g.created_at desc limit 1;
  if gid is not null then return gid; end if;
  if (select count(*) from public.ad_games where created_by = me and created_at > now() - interval '1 hour') >= 20 then raise exception 'rate_limited'; end if;

  insert into public.ad_games (deck_id, created_by) values (p_deck, me) returning id into gid;
  insert into public.ad_players (game_id, profile_id, accepted) values (gid, me, true), (gid, p_to, false);
  select coalesce(nullif(split_part(display_name, ' ', 1), ''), handle) into my_name from public.profiles where id = me;
  insert into public.notifications (profile_id, kind, title, body, href)
  values (p_to, 'play', my_name || ' te invita a AFTER DARK', 'Want to play? Una partida de cartas para dos. Tú decides.', '/afterdark/' || gid);
  return gid;
end;
$$;

-- Aceptar o rechazar. Al aceptar se reparten las cartas (ocultas hasta la revelación).
create or replace function public.ad_respond(p_game uuid, p_accept boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  g public.ad_games;
  my_name text;
begin
  select * into g from public.ad_games where id = p_game for update;
  if g.id is null or g.status <> 'invited' then return; end if;
  if not exists (select 1 from public.ad_players where game_id = p_game and profile_id = me and not accepted) then return; end if;
  select coalesce(nullif(split_part(display_name, ' ', 1), ''), handle) into my_name from public.profiles where id = me;
  if not p_accept then
    update public.ad_games set status = 'declined', finished_at = now() where id = p_game;
    return;
  end if;
  update public.ad_players set accepted = true where game_id = p_game and profile_id = me;
  update public.ad_players set card_id = public.ad_draw(g.deck_id) where game_id = p_game;
  update public.ad_games set status = 'ready' where id = p_game;
  if g.created_by is not null then
    insert into public.notifications (profile_id, kind, title, body, href)
    values (g.created_by, 'play', my_name || ' ha aceptado jugar', 'Your cards are ready.', '/afterdark/' || p_game);
  end if;
end;
$$;

-- Listo para revelar. Cuando todos están listos, se revelan a la vez y se elige el reto.
create or replace function public.ad_ready(p_game uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  g public.ad_games;
  ch uuid;
begin
  select * into g from public.ad_games where id = p_game for update;
  if g.id is null or g.status <> 'ready' then return; end if;
  update public.ad_players set ready = true where game_id = p_game and profile_id = me;
  if not found then return; end if;
  if exists (select 1 from public.ad_players where game_id = p_game and not ready) then return; end if;
  update public.ad_games
     set status = 'revealed', revealed_at = now(),
         is_match = (select count(distinct card_id) = 1 from public.ad_players where game_id = p_game)
   where id = p_game;
  ch := public.ad_pick(p_game);
  update public.ad_games set challenge_id = ch, used = array_append(used, ch) where id = p_game;
end;
$$;

-- Acciones sobre el reto: cambiar, saltar, completar o salir. Rechazar nunca penaliza.
create or replace function public.ad_act(p_game uuid, p_action text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  g public.ad_games;
  ch uuid;
begin
  select * into g from public.ad_games where id = p_game for update;
  if g.id is null or not exists (select 1 from public.ad_players where game_id = p_game and profile_id = me) then return; end if;
  if p_action = 'leave' then
    if g.status in ('invited', 'ready', 'revealed') then update public.ad_games set status = 'cancelled', finished_at = now() where id = p_game; end if;
    return;
  end if;
  if g.status <> 'revealed' then return; end if;
  if p_action in ('change', 'skip') then
    ch := public.ad_pick(p_game);
    update public.ad_games
       set challenge_id = ch, used = array_append(used, ch),
           changes = changes + (p_action = 'change')::int, skips = skips + (p_action = 'skip')::int
     where id = p_game;
  elsif p_action = 'complete' then
    update public.ad_games set status = 'done', completed = true, finished_at = now() where id = p_game;
  end if;
end;
$$;

-- Estado de la partida para un participante. Las cartas solo aparecen tras la revelación.
create or replace function public.ad_state(p_game uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  g public.ad_games;
  shown boolean;
  res jsonb;
begin
  select * into g from public.ad_games where id = p_game;
  if g.id is null or not exists (select 1 from public.ad_players where game_id = p_game and profile_id = me) then return null; end if;
  shown := g.status in ('revealed', 'done');
  select jsonb_build_object(
    'id', g.id, 'status', g.status, 'match', g.is_match, 'me', me, 'created_by', g.created_by,
    'completed', g.completed, 'changes', g.changes, 'skips', g.skips, 'created_at', g.created_at,
    'deck', (select jsonb_build_object('id', d.id, 'name', d.name, 'tagline', d.tagline) from public.ad_decks d where d.id = g.deck_id),
    'players', (
      select jsonb_agg(jsonb_build_object(
        'id', p.profile_id,
        'name', coalesce(nullif(pr.display_name, ''), pr.handle),
        'handle', pr.handle,
        'photo', pr.photo_url,
        'accepted', p.accepted,
        'ready', p.ready,
        'card', case when shown then (
          select jsonb_build_object('id', c.id, 'name', c.name, 'subtitle', c.subtitle, 'glyph', c.glyph, 'rarity', c.rarity,
                                    'family', c.family_id, 'family_name', f.name,
                                    'prompt', (select x.body from public.ad_challenges x where x.card_id = c.id and x.kind = 'solo' and x.active
                                               order by md5(x.id::text || g.id::text) limit 1))
            from public.ad_cards c join public.ad_families f on f.id = c.family_id where c.id = p.card_id) end
      ) order by p.joined_at, p.profile_id)
      from public.ad_players p join public.profiles pr on pr.id = p.profile_id where p.game_id = g.id),
    'challenge', case when shown then (
      select jsonb_build_object('id', x.id, 'title', x.title, 'body', x.body, 'category', x.category, 'kind', x.kind)
        from public.ad_challenges x where x.id = g.challenge_id) end
  ) into res;
  return res;
end;
$$;

-- Mis partidas (historial).
create or replace function public.ad_my_games()
returns table (id uuid, status text, is_match boolean, created_at timestamptz, other_id uuid, other_name text, invited_me boolean, my_card text)
language sql stable security definer set search_path = '' as $$
  select g.id, g.status, g.is_match, g.created_at, o.profile_id,
         coalesce(nullif(pr.display_name, ''), pr.handle),
         (g.created_by <> auth.uid() and not m.accepted),
         case when g.status in ('revealed', 'done') then c.name end
    from public.ad_games g
    join public.ad_players m on m.game_id = g.id and m.profile_id = auth.uid()
    join public.ad_players o on o.game_id = g.id and o.profile_id <> auth.uid()
    join public.profiles pr on pr.id = o.profile_id
    left join public.ad_cards c on c.id = m.card_id
   order by g.created_at desc
   limit 50;
$$;

-- ---------------------------------------------------------------------------
-- VAYRO SNAP: recuerdos compartidos entre dos conexiones
-- ---------------------------------------------------------------------------
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  game_id uuid references public.ad_games (id) on delete set null,
  created_by uuid not null references public.profiles (id) on delete cascade,
  partner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 120),
  note text not null default '' check (char_length(note) <= 500),
  photo_path text,
  -- La foto solo la ve la otra persona cuando la acepta. Hasta entonces, solo quien la subió.
  photo_ok boolean not null default false,
  created_at timestamptz not null default now(),
  check (created_by <> partner_id)
);
create index if not exists memories_created_by on public.memories (created_by, created_at desc);
create index if not exists memories_partner on public.memories (partner_id, created_at desc);
alter table public.memories enable row level security;
drop policy if exists "memories: los dos leen" on public.memories;
create policy "memories: los dos leen" on public.memories
  for select to authenticated using ((select auth.uid()) in (created_by, partner_id));
drop policy if exists "memories: cualquiera de los dos borra" on public.memories;
create policy "memories: cualquiera de los dos borra" on public.memories
  for delete to authenticated using ((select auth.uid()) in (created_by, partner_id));
-- Crear y aceptar fotos va por el servidor (comprueba la conexión y sube la foto a un bucket privado).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('memories', 'memories', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat', 'chat', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
-- Sin políticas de storage para estos buckets: solo el servidor sube y firma URLs temporales tras comprobar permisos.

-- ---------------------------------------------------------------------------
-- Chat de la noche: solo entre conexiones mutuas. Se abre con el primer mensaje y dura
-- un tiempo aleatorio entre 2 y 4 horas. Al cerrarse, los mensajes y fotos se borran.
-- ---------------------------------------------------------------------------
create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  a_id uuid not null references public.profiles (id) on delete cascade,
  b_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  expires_at timestamptz,
  unique (a_id, b_id),
  check (a_id < b_id)
);
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 1000),
  photo_path text,
  created_at timestamptz not null default now(),
  check (body <> '' or photo_path is not null)
);
create index if not exists chat_messages_chat on public.chat_messages (chat_id, created_at);
alter table public.chats enable row level security;
alter table public.chat_messages enable row level security;
drop policy if exists "chats: los dos leen" on public.chats;
create policy "chats: los dos leen" on public.chats for select to authenticated using ((select auth.uid()) in (a_id, b_id));
drop policy if exists "chat_messages: los dos leen" on public.chat_messages;
create policy "chat_messages: los dos leen" on public.chat_messages for select to authenticated
  using (exists (select 1 from public.chats c where c.id = chat_id and (select auth.uid()) in (c.a_id, c.b_id)));

-- Chat con una conexión (lo crea si no existe, todavía sin abrir).
create or replace function public.chat_with(p_other uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  cid uuid;
begin
  if me is null or p_other is null or p_other = me then raise exception 'invalid'; end if;
  if not public.vy_connected(me, p_other) then raise exception 'not_connected'; end if;
  insert into public.chats (a_id, b_id) values (least(me, p_other), greatest(me, p_other)) on conflict (a_id, b_id) do nothing;
  select id into cid from public.chats where a_id = least(me, p_other) and b_id = greatest(me, p_other);
  -- Otra noche, otro chat: si el anterior cerró hace más de 12 h (y ya se borró), empieza de cero.
  update public.chats set opened_at = null, expires_at = null
   where id = cid and expires_at is not null and expires_at <= now() - interval '12 hours'
     and not exists (select 1 from public.chat_messages where chat_id = cid);
  return cid;
end;
$$;

-- Enviar un mensaje. El primero abre el chat y fija su caducidad (aleatoria, 2–4 h).
create or replace function public.chat_send(p_chat uuid, p_body text, p_photo text default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  c public.chats;
  other uuid;
  mid uuid;
  my_name text;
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
    update public.chats set opened_at = now(), expires_at = now() + interval '2 hours' + random() * interval '2 hours' where id = p_chat;
    select coalesce(nullif(split_part(display_name, ' ', 1), ''), handle) into my_name from public.profiles where id = me;
    insert into public.notifications (profile_id, kind, title, body, href)
    values (other, 'chat', my_name || ' te ha escrito', 'El chat de la noche está abierto. Se cierra solo en unas horas.', '/chats/' || p_chat);
  end if;
  insert into public.chat_messages (chat_id, sender_id, body, photo_path) values (p_chat, me, left(coalesce(btrim(p_body), ''), 1000), p_photo) returning id into mid;
  return mid;
end;
$$;

-- Mis conexiones mutuas (los dos en la agenda del otro, sin bloqueos).
create or replace function public.my_connections()
returns table (profile_id uuid) language sql stable security definer set search_path = '' as $$
  select c.linked_profile_id from public.contacts c
   where c.owner_id = auth.uid() and c.linked_profile_id is not null
     and public.vy_connected(auth.uid(), c.linked_profile_id);
$$;

-- Limpieza: borra los mensajes de chats caducados y devuelve las rutas de fotos para borrarlas del storage.
-- La llama el servidor con la clave de servicio.
create or replace function public.chat_cleanup()
returns table (photo_path text) language sql volatile security definer set search_path = '' as $$
  with gone as (
    delete from public.chat_messages m using public.chats c
     where m.chat_id = c.id and c.expires_at is not null and c.expires_at <= now()
    returning m.photo_path
  )
  select photo_path from gone where photo_path is not null;
$$;

-- ---------------------------------------------------------------------------
-- Permisos de las funciones
-- ---------------------------------------------------------------------------
revoke execute on function public.vy_connected(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.ad_draw(text) from public, anon, authenticated;
revoke execute on function public.ad_pick(uuid) from public, anon, authenticated;
revoke execute on function public.chat_cleanup() from public, anon, authenticated;
revoke execute on function public.vy_connected_with(uuid) from public, anon;
revoke execute on function public.ad_invite(uuid, text) from public, anon;
revoke execute on function public.ad_respond(uuid, boolean) from public, anon;
revoke execute on function public.ad_ready(uuid) from public, anon;
revoke execute on function public.ad_act(uuid, text) from public, anon;
revoke execute on function public.ad_state(uuid) from public, anon;
revoke execute on function public.ad_my_games() from public, anon;
revoke execute on function public.chat_with(uuid) from public, anon;
revoke execute on function public.my_connections() from public, anon;
revoke execute on function public.chat_send(uuid, text, text) from public, anon;
grant execute on function public.vy_connected_with(uuid) to authenticated;
grant execute on function public.ad_invite(uuid, text) to authenticated;
grant execute on function public.ad_respond(uuid, boolean) to authenticated;
grant execute on function public.ad_ready(uuid) to authenticated;
grant execute on function public.ad_act(uuid, text) to authenticated;
grant execute on function public.ad_state(uuid) to authenticated;
grant execute on function public.ad_my_games() to authenticated;
grant execute on function public.chat_with(uuid) to authenticated;
grant execute on function public.my_connections() to authenticated;
grant execute on function public.chat_send(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Contenido inicial: baraja AFTER DARK (24 cartas en 4 familias) y sus retos
-- ---------------------------------------------------------------------------
insert into public.ad_decks (id, name, tagline) values ('after-dark', 'AFTER DARK', 'Your night. Your rules.') on conflict (id) do nothing;
insert into public.ad_rarities (id, label, weight) values
  ('normal', 'Normal', 100), ('especial', 'Especial', 35), ('rara', 'Rara', 12), ('limitada', 'Edición limitada', 4)
on conflict (id) do nothing;
insert into public.ad_families (id, deck_id, name, tagline, sort) values
  ('chemistry', 'after-dark', 'Chemistry', '¿Hay química?', 1),
  ('dare', 'after-dark', 'Dare', 'Atrévete', 2),
  ('confession', 'after-dark', 'Confession', 'Cuéntame algo', 3),
  ('duo', 'after-dark', 'Duo', 'Juntos', 4)
on conflict (id) do nothing;
insert into public.ad_cards (id, deck_id, family_id, name, subtitle, glyph, rarity, sort) values
  ('flame', 'after-dark', 'chemistry', 'The Flame', 'Lo que te enciende', '♨', 'normal', 1),
  ('spark', 'after-dark', 'chemistry', 'The Spark', 'Donde empieza todo', '✧', 'normal', 2),
  ('eye-contact', 'after-dark', 'chemistry', 'The Eye Contact', 'Diez segundos', '◉', 'especial', 3),
  ('crush', 'after-dark', 'chemistry', 'The Crush', 'El flechazo', '♥', 'rara', 4),
  ('magnet', 'after-dark', 'chemistry', 'The Magnet', 'Lo que atrae', '⊂⊃', 'normal', 5),
  ('vibe', 'after-dark', 'chemistry', 'The Vibe', 'La energía', '≋', 'normal', 6),
  ('wild-one', 'after-dark', 'dare', 'The Wild One', 'Sin pensarlo', '✶', 'normal', 7),
  ('challenger', 'after-dark', 'dare', 'The Challenger', 'Acepta el reto', '⚔', 'normal', 8),
  ('temptation', 'after-dark', 'dare', 'The Temptation', 'Una pregunta atrevida', '♠', 'rara', 9),
  ('showtime', 'after-dark', 'dare', 'The Showtime', 'Tu escenario', '♫', 'normal', 10),
  ('chaos', 'after-dark', 'dare', 'The Chaos', 'Plan absurdo', '✺', 'normal', 11),
  ('bold', 'after-dark', 'dare', 'The Bold', 'Una pequeña locura', '▲', 'especial', 12),
  ('secret', 'after-dark', 'confession', 'The Secret', 'Pocas personas lo saben', '✕', 'rara', 13),
  ('past', 'after-dark', 'confession', 'The Past', 'Tu mejor noche', '☾', 'normal', 14),
  ('dream', 'after-dark', 'confession', 'The Dream', 'Lo que quieres vivir', '☁', 'normal', 15),
  ('truth', 'after-dark', 'confession', 'The Truth', 'Primera impresión', '◈', 'normal', 16),
  ('desire', 'after-dark', 'confession', 'The Desire', 'Lo que siempre pospones', '✿', 'especial', 17),
  ('unexpected', 'after-dark', 'confession', 'The Unexpected', 'Nadie lo vio venir', '?!', 'normal', 18),
  ('duo', 'after-dark', 'duo', 'The Duo', 'Nombre secreto', '∞', 'normal', 19),
  ('memory', 'after-dark', 'duo', 'The Memory', 'Esta noche', '✦', 'especial', 20),
  ('sound', 'after-dark', 'duo', 'The Sound', 'Vuestra canción', '♪', 'normal', 21),
  ('photo', 'after-dark', 'duo', 'The Photo', 'Si los dos queréis', '◐', 'normal', 22),
  ('story', 'after-dark', 'duo', 'The Story', 'Protagonistas', '❝', 'normal', 23),
  ('connection', 'after-dark', 'duo', 'The Connection', 'Tres en común', '⟡', 'limitada', 24)
on conflict (id) do nothing;

do $$
begin
  if exists (select 1 from public.ad_challenges) then return; end if;

  -- Pregunta propia de cada carta (solo): cada jugador ve la de su carta.
  insert into public.ad_challenges (kind, card_id, title, body, category) values
  ('solo','flame','The Flame','¿Qué es lo primero que te llama la atención de alguien?','Chemistry'),
  ('solo','flame','The Flame','¿Qué detalle te conquista sin que la otra persona lo sepa?','Chemistry'),
  ('solo','flame','The Flame','¿Crees en la química a primera vista? Defiéndelo.','Chemistry'),
  ('solo','spark','The Spark','Describe tu tipo de persona ideal en tres palabras.','Chemistry'),
  ('solo','spark','The Spark','¿Qué hace que una conversación sea especial?','Chemistry'),
  ('solo','eye-contact','The Eye Contact','Si los dos queréis: manteneos la mirada diez segundos. Después, contad qué habéis pensado.','Chemistry'),
  ('solo','crush','The Crush','¿Cuál ha sido tu flechazo más inesperado?','Chemistry'),
  ('solo','magnet','The Magnet','¿Qué hace que alguien te resulte interesante de verdad?','Chemistry'),
  ('solo','vibe','The Vibe','Describe en una frase la energía que te transmite la otra persona.','Chemistry'),
  ('solo','wild-one','The Wild One','Haz un cumplido original. Prohibido hablar del físico.','Dare'),
  ('solo','wild-one','The Wild One','Inventa un apodo para la otra persona y explica por qué.','Dare'),
  ('solo','wild-one','The Wild One','Preséntate como si fueras famoso. Tienes diez segundos.','Dare'),
  ('solo','challenger','The Challenger','Baila quince segundos de la canción que esté sonando.','Dare'),
  ('solo','challenger','The Challenger','Imita a un personaje famoso. La otra persona tiene que adivinarlo.','Dare'),
  ('solo','challenger','The Challenger','Inventa en voz alta una historia absurda sobre cómo os habéis conocido.','Dare'),
  ('solo','temptation','The Temptation','Haz una pregunta atrevida (la otra persona puede pasar sin explicaciones).','Dare'),
  ('solo','temptation','The Temptation','Describe una cita inesperada que te encantaría tener.','Dare'),
  ('solo','temptation','The Temptation','Di algo que normalmente no te atreverías a decir.','Dare'),
  ('solo','showtime','The Showtime','Elige una canción para la otra persona y canta el estribillo.','Dare'),
  ('solo','chaos','The Chaos','Propón el plan más absurdo posible para lo que queda de noche.','Dare'),
  ('solo','bold','The Bold','Confiesa una pequeña locura que hayas hecho.','Dare'),
  ('solo','secret','The Secret','Cuenta algo que pocas personas saben de ti.','Confession'),
  ('solo','secret','The Secret','¿Cuál es tu mayor debilidad (la confesable)?','Confession'),
  ('solo','past','The Past','¿Cuál ha sido tu noche más memorable?','Confession'),
  ('solo','dream','The Dream','¿Qué experiencia te gustaría vivir antes de que acabe el año?','Confession'),
  ('solo','truth','The Truth','¿Qué primera impresión suele tener la gente de ti? ¿Acierta?','Confession'),
  ('solo','desire','The Desire','¿Qué te gustaría hacer pero siempre pospones?','Confession'),
  ('solo','unexpected','The Unexpected','¿Qué es lo más inesperado que te ha pasado conociendo a alguien?','Confession'),
  ('solo','duo','The Duo','Propón un nombre secreto para vosotros dos.','Duo'),
  ('solo','memory','The Memory','Elige un detalle de esta noche que quieras recordar.','Duo'),
  ('solo','sound','The Sound','Elige una canción que represente este momento.','Duo'),
  ('solo','photo','The Photo','Si los dos queréis, haceos una foto juntos. Si no, describid la foto que os haríais.','Duo'),
  ('solo','story','The Story','Empieza una historia en la que los dos seáis protagonistas. Una frase cada uno.','Duo'),
  ('solo','connection','The Connection','Encontrad tres cosas que tengáis en común. Tenéis un minuto.','Duo');

  -- AFTER DARK MATCH: experiencias que se desbloquean al coincidir en la misma carta (varias por carta).
  insert into public.ad_challenges (kind, card_id, title, body, category) values
  ('match','flame','Same flame','Cada uno dice qué le ha llamado la atención del otro. Sin filtros, sin prisa.','Chemistry'),
  ('match','flame','Fuego cruzado','Decid a la vez, a la de tres, una palabra que defina al otro. Luego explicadla.','Chemistry'),
  ('match','spark','Vuestra chispa','Elegid juntos una canción que suene a cómo ha empezado esta noche.','Chemistry'),
  ('match','spark','Primera frase','Recordad cuál fue la primera frase que os dijisteis. ¿Quién la recuerda mejor?','Chemistry'),
  ('match','eye-contact','Sin palabras','Si queréis: veinte segundos mirándoos sin hablar. El primero que se ría elige el siguiente plan.','Chemistry'),
  ('match','eye-contact','Lo que dicen los ojos','Adivinad tres cosas del otro solo por cómo mira. Luego confirmad.','Chemistry'),
  ('match','crush','Doble flechazo','Contaos, del 1 al 10, cuánto os ha sorprendido conoceros esta noche. Y por qué.','Chemistry'),
  ('match','crush','Plan de segunda cita','Diseñad en un minuto la segunda cita perfecta. Si os gusta a los dos, guardadla como recuerdo.','Chemistry'),
  ('match','magnet','Polos opuestos','Encontrad una cosa en la que seáis totalmente opuestos y otra en la que seáis iguales.','Chemistry'),
  ('match','magnet','Imán','Cada uno dice qué es lo que más le ha atraído de la conversación hasta ahora.','Chemistry'),
  ('match','vibe','Misma energía','Describid la energía del otro con un color, una canción y un plan.','Chemistry'),
  ('match','vibe','Ola compartida','Elegid un baile de diez segundos y hacedlo a la vez. Sin ensayar.','Chemistry'),
  ('match','wild-one','Wild & wild','Cada uno inventa un reto espontáneo para el otro. Se puede pasar sin explicaciones.','Dare'),
  ('match','wild-one','Apodos oficiales','Poneos un apodo el uno al otro. A partir de ahora, solo os llamáis así esta noche.','Dare'),
  ('match','challenger','Duelo','Piedra, papel o tijera al mejor de cinco. Quien gane elige la próxima canción.','Dare'),
  ('match','challenger','Imitación doble','Imitad a la vez al mismo famoso. Que alguien de alrededor elija quién lo hace mejor.','Dare'),
  ('match','temptation','Tentación compartida','Una pregunta coqueta para cada uno: «¿qué harías si esta noche no acabara nunca?».','Dare'),
  ('match','temptation','La pregunta prohibida','Cada uno escribe en el móvil una pregunta atrevida y se la enseña al otro. Responder es opcional.','Dare'),
  ('match','showtime','Dúo estelar','Elegid un estribillo y cantadlo juntos. Volumen: el que os atreváis.','Dare'),
  ('match','showtime','Videoclip','Inventad la coreografía de diez segundos de vuestra canción del verano.','Dare'),
  ('match','chaos','Caos total','Inventad el plan más absurdo posible para esta noche… y elegid una parte para hacerla de verdad.','Dare'),
  ('match','chaos','Historia imposible','Inventad cómo os conocisteis en una versión ridícula y contádsela a alguien.','Dare'),
  ('match','bold','Atrevidos','Cada uno confiesa la locura más grande que haría esta noche si nadie se enterara.','Dare'),
  ('match','bold','Sin red','Decid una cosa que pensasteis del otro al conoceros y no dijisteis.','Dare'),
  ('match','secret','Secreto por secreto','Un secreto pequeño cada uno. Totalmente voluntario: «paso» también vale.','Confession'),
  ('match','secret','Pacto','Contaos algo que no le hayáis contado a nadie esta semana y haced un pacto de silencio.','Confession'),
  ('match','past','Mejores noches','Contad vuestra mejor noche y decidid cuál gana. El perdedor invita al agua.','Confession'),
  ('match','past','Rebobinar','Si pudierais repetir un momento de vuestra vida, ¿cuál sería? Contadlo en treinta segundos.','Confession'),
  ('match','dream','Mismo sueño','Encontrad un viaje o experiencia que os gustaría vivir a los dos.','Confession'),
  ('match','dream','Lista de deseos','Haced juntos una lista de tres cosas para este año.','Confession'),
  ('match','truth','Verdad o impresión','Cada uno dice qué impresión le dio el otro al principio. Después, si ha cambiado.','Confession'),
  ('match','truth','Detector','Dos verdades y una mentira cada uno. A ver quién pilla más.','Confession'),
  ('match','desire','Sin posponer','Elegid algo que los dos llevéis tiempo posponiendo y poneos una fecha.','Confession'),
  ('match','desire','Si fuera hoy','¿Qué haríais esta noche si supierais que mañana no hay que madrugar?','Confession'),
  ('match','unexpected','Lo inesperado','Contad lo más inesperado que os ha pasado esta noche. Incluido conoceros.','Confession'),
  ('match','unexpected','Giro de guion','Inventad un giro de guion para lo que queda de noche.','Confession'),
  ('match','duo','Nombre en clave','Inventad un nombre secreto para vosotros dos y un saludo que solo vosotros entendáis.','Duo'),
  ('match','duo','Equipo','Elegid un reto pequeño para hacer juntos antes de que acabe la noche.','Duo'),
  ('match','memory','Recuerdo instantáneo','Cread un recuerdo de esta noche: una frase, una foto si queréis, y guardadlo en Vayro.','Duo'),
  ('match','memory','Cápsula','Escribid una frase que queráis leer dentro de un mes. Guardadla como recuerdo.','Duo'),
  ('match','sound','Banda sonora','Elegid juntos la canción de esta noche. Pedidla si podéis.','Duo'),
  ('match','sound','Playlist','Tres canciones cada uno para una playlist compartida de esta noche.','Duo'),
  ('match','photo','La foto','Si los dos queréis, una foto juntos con la pose más elegante posible. Si no, la más ridícula… sin foto.','Duo'),
  ('match','photo','Encuadre','Haced una foto de algo de esta noche que os represente a los dos (no hace falta salir).','Duo'),
  ('match','story','Protagonistas','Inventad la película de vuestra noche: título, género y final.','Duo'),
  ('match','story','Spin-off','Imaginad cómo será la próxima vez que os veáis.','Duo'),
  ('match','connection','Conexión total','Encontrad cinco cosas en común en dos minutos. Si lo conseguís, guardad el recuerdo.','Duo'),
  ('match','connection','Edición limitada','Habéis coincidido en la carta más rara. Elegid juntos qué hacer con lo que queda de noche.','Duo');

  -- Retos combinados para dos cartas distintas, según el par de familias.
  insert into public.ad_challenges (kind, family_a, family_b, title, body, category) values
  ('combo','chemistry','chemistry','Química pura','Cada uno dice qué le ha llamado la atención del otro y qué le ha sorprendido después.','Chemistry'),
  ('combo','chemistry','chemistry','Tres palabras','Describid al otro en tres palabras. Luego decid cuál es la más acertada.','Chemistry'),
  ('combo','chemistry','dare','Llama salvaje','Di algo que te haya llamado la atención de la otra persona y después inventad un apodo divertido.','Mix'),
  ('combo','chemistry','dare','Cumplido y reto','Uno hace un cumplido original; el otro responde con un reto de diez segundos.','Mix'),
  ('combo','chemistry','dare','Química en escena','Cantad juntos un trozo de la canción que mejor describa vuestra química.','Mix'),
  ('combo','chemistry','confession','Primera impresión','Contad la primera impresión que os disteis y algo que pocos saben de vosotros.','Mix'),
  ('combo','chemistry','confession','Lo que no se ve','Cada uno dice algo que le atrae de alguien y que casi nadie nota.','Mix'),
  ('combo','chemistry','duo','Vuestra canción','Elegid la canción que os describe ahora mismo y explicad por qué.','Mix'),
  ('combo','chemistry','duo','Tres en común','Encontrad tres cosas en común y una que os haga totalmente distintos.','Mix'),
  ('combo','confession','confession','Confesionario','Una confesión pequeña cada uno. «Paso» también vale.','Confession'),
  ('combo','confession','confession','Noches memorables','Contad vuestra noche más memorable en treinta segundos cada uno.','Confession'),
  ('combo','confession','dare','Verdad atrevida','Uno hace una pregunta atrevida; el otro puede responder o cambiarla por un reto.','Mix'),
  ('combo','confession','dare','Locura confesada','Confesad una pequeña locura y representadla en diez segundos.','Mix'),
  ('combo','confession','duo','Recuerdo verdadero','Cada uno cuenta un recuerdo bonito y juntos creáis uno nuevo de esta noche.','Mix'),
  ('combo','confession','duo','Plan pendiente','Decid algo que siempre posponéis y elegid uno para hacerlo juntos algún día.','Mix'),
  ('combo','dare','dare','Doble reto','Cada uno propone un reto espontáneo al otro. Se puede pasar sin dar explicaciones.','Dare'),
  ('combo','dare','dare','Show','Diez segundos de baile cada uno. El otro puntúa del 1 al 10.','Dare'),
  ('combo','dare','duo','Plan absurdo','Inventad un plan absurdo para esta noche y elegid una parte para hacerla de verdad.','Mix'),
  ('combo','dare','duo','Apodos','Poneos un apodo y cread un saludo secreto de tres movimientos.','Mix'),
  ('combo','duo','duo','Equipo','Inventad un nombre para vosotros y un reto para hacer juntos antes de que acabe la noche.','Duo'),
  ('combo','duo','duo','La historia','Inventad una historia en la que los dos seáis protagonistas. Una frase cada uno.','Duo');
end $$;
