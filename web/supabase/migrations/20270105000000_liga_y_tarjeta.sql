-- Vayro · Liga del mes y tarjeta personalizable.
-- Se puede ejecutar entera en el SQL Editor. Es idempotente.

-- ---------------------------------------------------------------------------
-- Estilo de la tarjeta (tema, fondo, letra, pegatina). La web valida los valores.
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists card_style jsonb not null default '{}'::jsonb;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_card_style_size') then
    alter table public.profiles add constraint profiles_card_style_size
      check (jsonb_typeof(card_style) = 'object' and pg_column_size(card_style) < 1024);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Liga: cuenta la gente que cada miembro ha guardado en persona entre dos fechas.
-- Solo se comparten totales: nadie ve a quién ha conocido otro miembro.
-- Ahora todo es Night, así que ya no se filtra por modo.
-- ---------------------------------------------------------------------------
drop function if exists public.league_ranking(uuid, date);
create or replace function public.league_ranking(p_league uuid, p_since date, p_until date default null)
returns table (profile_id uuid, handle text, display_name text, photo_url text, points integer, nights integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.league_members m where m.league_id = p_league and m.profile_id = auth.uid()) then
    return;
  end if;
  return query
    select p.id, p.handle, p.display_name, p.photo_url,
           count(c.id)::int as points,
           count(distinct c.met_on)::int as nights
      from public.league_members m
      join public.profiles p on p.id = m.profile_id
      left join public.contacts c
        on c.owner_id = m.profile_id
       and c.source in ('nfc', 'qr', 'exchange', 'link')
       and c.linked_profile_id is not null
       and c.met_on >= p_since
       and (p_until is null or c.met_on < p_until)
     where m.league_id = p_league
     group by p.id, p.handle, p.display_name, p.photo_url
     order by points desc, nights desc, p.display_name;
end;
$$;

-- Mis ligas con su código y cuántos miembros tienen.
create or replace function public.my_leagues()
returns table (id uuid, name text, code text, members integer, owner boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.name, l.code,
         (select count(*)::int from public.league_members x where x.league_id = l.id),
         l.owner_id = auth.uid()
    from public.leagues l
    join public.league_members m on m.league_id = l.id and m.profile_id = auth.uid()
   order by m.joined_at;
$$;

revoke execute on function public.league_ranking(uuid, date, date) from public, anon;
revoke execute on function public.my_leagues() from public, anon;
revoke execute on function public.leave_league(uuid) from public, anon;
grant execute on function public.league_ranking(uuid, date, date) to authenticated;
grant execute on function public.my_leagues() to authenticated;
grant execute on function public.leave_league(uuid) to authenticated;
grant execute on function public.create_league(text) to authenticated;
grant execute on function public.join_league(text) to authenticated;

notify pgrst, 'reload schema';
