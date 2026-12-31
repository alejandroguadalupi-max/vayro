-- Vayro · avisos en vivo, chats tipo mensajería (leído, escribiendo, último mensaje) e invitaciones que saltan.
-- Se puede ejecutar entera en el SQL Editor. Es idempotente. Necesita la migración de AFTER DARK.

-- ---------------------------------------------------------------------------
-- Chats: quién ha leído hasta cuándo y quién está escribiendo
-- ---------------------------------------------------------------------------
alter table public.chats add column if not exists a_read_at timestamptz;
alter table public.chats add column if not exists b_read_at timestamptz;
alter table public.chats add column if not exists a_typing_at timestamptz;
alter table public.chats add column if not exists b_typing_at timestamptz;

-- Marcar el chat como leído (al abrirlo o al recibir mensajes con él abierto).
create or replace function public.chat_read(p_chat uuid)
returns void language sql volatile security definer set search_path = '' as $$
  update public.chats
     set a_read_at = case when a_id = auth.uid() then now() else a_read_at end,
         b_read_at = case when b_id = auth.uid() then now() else b_read_at end
   where id = p_chat and auth.uid() in (a_id, b_id);
  update public.notifications set read_at = now()
   where profile_id = auth.uid() and kind = 'chat' and href = '/chats/' || p_chat and read_at is null;
$$;

-- «Escribiendo…»: se guarda la hora; el otro lo ve durante unos segundos.
create or replace function public.chat_typing(p_chat uuid)
returns void language sql volatile security definer set search_path = '' as $$
  update public.chats
     set a_typing_at = case when a_id = auth.uid() then now() else a_typing_at end,
         b_typing_at = case when b_id = auth.uid() then now() else b_typing_at end
   where id = p_chat and auth.uid() in (a_id, b_id) and (expires_at is null or expires_at > now());
$$;

-- Estado del chat para quien lo mira: hasta dónde ha leído el otro y si está escribiendo.
create or replace function public.chat_peer(p_chat uuid)
returns table (other_id uuid, other_read_at timestamptz, other_typing boolean)
language sql stable security definer set search_path = '' as $$
  select case when c.a_id = auth.uid() then c.b_id else c.a_id end,
         case when c.a_id = auth.uid() then c.b_read_at else c.a_read_at end,
         coalesce(case when c.a_id = auth.uid() then c.b_typing_at else c.a_typing_at end > now() - interval '6 seconds', false)
    from public.chats c
   where c.id = p_chat and auth.uid() in (c.a_id, c.b_id);
$$;

-- Mis chats con su último mensaje y cuántos no he leído (para la lista, estilo mensajería).
create or replace function public.my_chats()
returns table (
  chat_id uuid, other_id uuid, other_name text, other_photo text,
  opened_at timestamptz, expires_at timestamptz,
  last_body text, last_photo boolean, last_mine boolean, last_at timestamptz,
  unread int, other_typing boolean
)
language sql stable security definer set search_path = '' as $$
  select c.id, o.id, coalesce(nullif(o.display_name, ''), o.handle), o.photo_url,
         c.opened_at, c.expires_at,
         l.body, l.photo_path is not null, l.sender_id = auth.uid(), l.created_at,
         (select count(*)::int from public.chat_messages m
           where m.chat_id = c.id and m.sender_id <> auth.uid()
             and m.created_at > coalesce(case when c.a_id = auth.uid() then c.a_read_at else c.b_read_at end, '-infinity')),
         coalesce(case when c.a_id = auth.uid() then c.b_typing_at else c.a_typing_at end > now() - interval '6 seconds', false)
    from public.chats c
    join public.profiles o on o.id = case when c.a_id = auth.uid() then c.b_id else c.a_id end
    left join lateral (
      select m.body, m.photo_path, m.sender_id, m.created_at from public.chat_messages m
       where m.chat_id = c.id order by m.created_at desc limit 1
    ) l on true
   where auth.uid() in (c.a_id, c.b_id) and public.vy_connected(c.a_id, c.b_id)
   order by coalesce(l.created_at, c.created_at) desc;
$$;

-- ---------------------------------------------------------------------------
-- Pulso: todo lo nuevo para el usuario en una sola llamada (la web la consulta cada pocos segundos
-- y en cuanto llega un evento en tiempo real). Sirve para las notificaciones emergentes y los contadores.
-- ---------------------------------------------------------------------------
create or replace function public.vy_pulse()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'notifications', (select count(*) from public.notifications n where n.profile_id = auth.uid() and n.read_at is null),
    'latest', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select n.id, n.kind, n.title, n.body, n.href, n.created_at from public.notifications n
         where n.profile_id = auth.uid() and n.read_at is null and n.created_at > now() - interval '30 minutes'
         order by n.created_at desc limit 5
      ) x), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(x order by x.at desc) from (
        select distinct on (m.chat_id) m.id, m.chat_id as chat, m.body, m.photo_path is not null as photo, m.created_at as at,
               coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) as name, p.photo_url as avatar
          from public.chat_messages m
          join public.chats c on c.id = m.chat_id
          join public.profiles p on p.id = m.sender_id
         where auth.uid() in (c.a_id, c.b_id) and m.sender_id <> auth.uid()
           and m.created_at > coalesce(case when c.a_id = auth.uid() then c.a_read_at else c.b_read_at end, '-infinity')
         order by m.chat_id, m.created_at desc
      ) x), '[]'::jsonb),
    'invites', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'name', coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle), 'avatar', p.photo_url, 'at', g.created_at) order by g.created_at desc)
        from public.ad_games g
        join public.ad_players me on me.game_id = g.id and me.profile_id = auth.uid() and not me.accepted
        join public.profiles p on p.id = g.created_by
       where g.status = 'invited' and g.created_at > now() - interval '12 hours'), '[]'::jsonb),
    'requests', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'view', r.view, 'at', r.created_at) order by r.created_at desc)
        from public.exchange_requests r
       where r.to_profile_id = auth.uid() and r.expires_at > now()), '[]'::jsonb)
  );
$$;

revoke execute on function public.chat_read(uuid) from public, anon;
revoke execute on function public.chat_typing(uuid) from public, anon;
revoke execute on function public.chat_peer(uuid) from public, anon;
revoke execute on function public.my_chats() from public, anon;
revoke execute on function public.vy_pulse() from public, anon;
grant execute on function public.chat_read(uuid) to authenticated;
grant execute on function public.chat_typing(uuid) to authenticated;
grant execute on function public.chat_peer(uuid) to authenticated;
grant execute on function public.my_chats() to authenticated;
grant execute on function public.vy_pulse() to authenticated;

-- Una invitación que se acepta o se rechaza deja de estar pendiente en los avisos.
create or replace function public.ad_clear_invite_notice()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'invited' then
    update public.notifications set read_at = coalesce(read_at, now())
     where kind = 'play' and href = '/afterdark/' || new.id and read_at is null
       and profile_id in (select profile_id from public.ad_players where game_id = new.id and profile_id is distinct from new.created_by);
  end if;
  return new;
end;
$$;
drop trigger if exists ad_games_clear_invite on public.ad_games;
create trigger ad_games_clear_invite after update of status on public.ad_games
  for each row when (old.status = 'invited') execute function public.ad_clear_invite_notice();

-- ---------------------------------------------------------------------------
-- Tiempo real: los mensajes y avisos nuevos se empujan al navegador al instante.
-- (Cada usuario solo recibe lo que la RLS le deja leer.)
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages') then
      alter publication supabase_realtime add table public.chat_messages;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
      alter publication supabase_realtime add table public.notifications;
    end if;
  end if;
end $$;
