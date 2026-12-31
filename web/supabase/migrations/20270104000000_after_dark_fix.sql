-- AFTER DARK: aceptar una invitación nunca falla en silencio, y los fallos de la web quedan registrados.
-- Se puede ejecutar varias veces.

-- ---------------------------------------------------------------------------
-- Aceptar / rechazar: si no se puede, dice por qué (antes volvía sin hacer nada).
-- Aceptar dos veces (o cuando ya está repartida) no es un error: simplemente sigue la partida.
-- ---------------------------------------------------------------------------
create or replace function public.ad_respond(p_game uuid, p_accept boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  g public.ad_games;
  mine public.ad_players;
  my_name text;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select * into g from public.ad_games where id = p_game for update;
  if g.id is null then raise exception 'game_gone'; end if;
  select * into mine from public.ad_players where game_id = p_game and profile_id = me;
  if mine.profile_id is null then raise exception 'not_in_game'; end if;
  if (select count(*) from public.ad_players where game_id = p_game) < 2 then raise exception 'game_gone'; end if;

  if g.status <> 'invited' then
    -- Ya aceptada y repartida: aceptar otra vez es seguir jugando.
    if p_accept and g.status in ('ready', 'revealed', 'done') then return; end if;
    if not p_accept and g.status in ('declined', 'cancelled') then return; end if;
    raise exception 'game_closed';
  end if;
  if mine.accepted then
    if p_accept then return; end if;
    -- Quien invita no "rechaza": termina la partida.
    update public.ad_games set status = 'cancelled', finished_at = now() where id = p_game;
    return;
  end if;

  select coalesce(nullif(split_part(display_name, ' ', 1), ''), handle) into my_name from public.profiles where id = me;
  if not p_accept then
    update public.ad_games set status = 'declined', finished_at = now() where id = p_game;
    return;
  end if;

  update public.ad_players set accepted = true where game_id = p_game and profile_id = me;
  update public.ad_players set card_id = public.ad_draw(g.deck_id) where game_id = p_game;
  if exists (select 1 from public.ad_players where game_id = p_game and card_id is null) then raise exception 'no_cards'; end if;
  update public.ad_games set status = 'ready' where id = p_game;
  if g.created_by is not null and g.created_by <> me then
    insert into public.notifications (profile_id, kind, title, body, href)
    values (g.created_by, 'play', coalesce(my_name, 'Tu conexión') || ' ha aceptado jugar', 'Your cards are ready.', '/afterdark/' || p_game);
  end if;
end;
$$;
revoke execute on function public.ad_respond(uuid, boolean) from public, anon;
grant execute on function public.ad_respond(uuid, boolean) to authenticated;

-- Reparto: si por lo que sea no hay carta con peso, cualquier carta activa del mazo.
create or replace function public.ad_draw(p_deck text)
returns text language sql volatile security definer set search_path = '' as $$
  select coalesce(
    (select c.id from public.ad_cards c join public.ad_rarities r on r.id = c.rarity
      where c.deck_id = p_deck and c.active and r.weight > 0
      order by -ln(1 - random()) / r.weight limit 1),
    (select c.id from public.ad_cards c where c.deck_id = p_deck and c.active order by random() limit 1)
  );
$$;
revoke execute on function public.ad_draw(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Registro de fallos de la web (pantallas que no cargan, botones que fallan).
-- Solo se escribe desde la propia web; solo lo lee el equipo (clave de servicio).
-- ---------------------------------------------------------------------------
create table if not exists public.client_errors (
  id bigint generated always as identity primary key,
  profile_id uuid references public.profiles (id) on delete cascade,
  at timestamptz not null default now(),
  place text not null default '' check (char_length(place) <= 80),
  message text not null default '' check (char_length(message) <= 2000),
  url text not null default '' check (char_length(url) <= 300),
  agent text not null default '' check (char_length(agent) <= 300)
);
create index if not exists client_errors_at on public.client_errors (at desc);
alter table public.client_errors enable row level security;
-- Sin políticas: nadie lo lee ni escribe directamente; solo con vy_log_error y la clave de servicio.

create or replace function public.vy_log_error(p_place text, p_message text, p_url text, p_agent text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then return; end if;
  if (select count(*) from public.client_errors where profile_id = me and at > now() - interval '1 hour') >= 30 then return; end if;
  insert into public.client_errors (profile_id, place, message, url, agent)
  values (me, left(coalesce(p_place, ''), 80), left(coalesce(p_message, ''), 2000), left(coalesce(p_url, ''), 300), left(coalesce(p_agent, ''), 300));
  delete from public.client_errors where at < now() - interval '30 days';
end;
$$;
revoke execute on function public.vy_log_error(text, text, text, text) from public, anon;
grant execute on function public.vy_log_error(text, text, text, text) to authenticated;
