-- Vayro · Planes: a qué fiesta va cada uno esta semana.
-- Se puede ejecutar entera en el SQL Editor. Es idempotente.
--
-- Cada persona apunta una fiesta por noche (hoy y los próximos 13 días).
-- Quién lo ve: solo sus amigos de la Liga (gente con la que comparte alguna liga),
-- nunca desconocidos ni gente bloqueada. Del resto de Vayro solo se ven totales
-- por fiesta ("8 personas van"), sin nombres.

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  night date not null,
  place text not null check (char_length(place) between 2 and 60),
  place_key text not null check (char_length(place_key) between 2 and 60),
  created_at timestamptz not null default now(),
  unique (profile_id, night)
);
create index if not exists plans_night_key on public.plans (night, place_key);

alter table public.plans enable row level security;
drop policy if exists plans_own_select on public.plans;
create policy plans_own_select on public.plans for select to authenticated using (profile_id = auth.uid());
-- Se escribe solo con las funciones de abajo (validan fecha y avisan a amigos).
revoke insert, update, delete on public.plans from anon, authenticated;
grant select on public.plans to authenticated;

-- Apuntar (o cambiar) mi fiesta de una noche. Devuelve 'ok', 'date' o 'invalid'.
create or replace function public.set_plan(p_night date, p_place text, p_key text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_place text := left(regexp_replace(btrim(coalesce(p_place, '')), '\s+', ' ', 'g'), 60);
  v_key text := left(btrim(coalesce(p_key, '')), 60);
  v_prev text;
  v_name text;
begin
  if me is null or not exists (select 1 from public.profiles where id = me) then
    return 'invalid';
  end if;
  if char_length(v_place) < 2 or char_length(v_key) < 2 then
    return 'invalid';
  end if;
  if p_night < current_date - 1 or p_night > current_date + 13 then
    return 'date';
  end if;

  select place_key into v_prev from public.plans where profile_id = me and night = p_night;
  insert into public.plans (profile_id, night, place, place_key)
  values (me, p_night, v_place, v_key)
  on conflict (profile_id, night) do update set place = excluded.place, place_key = excluded.place_key, created_at = now();

  -- Limpieza: los planes viejos no sirven para nada.
  delete from public.plans where night < current_date - 7;

  -- Aviso a los amigos que ya iban al mismo sitio esa noche (una vez por cambio).
  if v_prev is distinct from v_key then
    select coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) into v_name from public.profiles p where p.id = me;
    insert into public.notifications (profile_id, kind, title, body, href)
    select distinct o.profile_id, 'system',
           left(v_name || ' también va a ' || v_place, 120),
           'Os veis allí. Mira quién más va en Inicio.', '/panel#planes'
      from public.plans o
      join public.league_members a on a.profile_id = o.profile_id
      join public.league_members b on b.league_id = a.league_id and b.profile_id = me
     where o.night = p_night and o.place_key = v_key and o.profile_id <> me
       and not exists (
         select 1 from public.blocks k
          where (k.owner_id = me and k.blocked_profile_id = o.profile_id)
             or (k.owner_id = o.profile_id and k.blocked_profile_id = me));
  end if;
  return 'ok';
end;
$$;

create or replace function public.clear_plan(p_night date)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.plans where profile_id = auth.uid() and night = p_night;
$$;

-- Planes de mis amigos de la Liga entre dos fechas (yo no incluido).
create or replace function public.friends_plans(p_from date, p_to date)
returns table (profile_id uuid, handle text, display_name text, photo_url text, night date, place text, place_key text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (o.id) p.id, p.handle, p.display_name, p.photo_url, o.night, o.place, o.place_key
    from public.plans o
    join public.profiles p on p.id = o.profile_id
    join public.league_members a on a.profile_id = o.profile_id
    join public.league_members b on b.league_id = a.league_id and b.profile_id = auth.uid()
   where o.night between p_from and p_to
     and o.profile_id <> auth.uid()
     and not exists (
       select 1 from public.blocks k
        where (k.owner_id = auth.uid() and k.blocked_profile_id = o.profile_id)
           or (k.owner_id = o.profile_id and k.blocked_profile_id = auth.uid()))
   order by o.id;
$$;

-- Lo que más suena en Vayro: solo totales por fiesta y noche, sin nombres.
create or replace function public.popular_plans(p_from date, p_to date)
returns table (night date, place text, place_key text, people integer)
language sql
stable
security definer
set search_path = ''
as $$
  select o.night, mode() within group (order by o.place), o.place_key, count(*)::int
    from public.plans o
   where o.night between p_from and p_to
     and auth.uid() is not null
   group by o.night, o.place_key
  having count(*) >= 2
   order by count(*) desc, o.night
   limit 12;
$$;

revoke execute on function public.set_plan(date, text, text) from public, anon;
revoke execute on function public.clear_plan(date) from public, anon;
revoke execute on function public.friends_plans(date, date) from public, anon;
revoke execute on function public.popular_plans(date, date) from public, anon;
grant execute on function public.set_plan(date, text, text) to authenticated;
grant execute on function public.clear_plan(date) to authenticated;
grant execute on function public.friends_plans(date, date) to authenticated;
grant execute on function public.popular_plans(date, date) to authenticated;

notify pgrst, 'reload schema';
