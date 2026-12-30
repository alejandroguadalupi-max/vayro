-- Vayro · pausa del perfil, tarjetas guardadas, modo del encuentro y ligas Night.
-- Se puede ejecutar entera en el SQL Editor de Supabase. Es idempotente.

-- ---------------------------------------------------------------------------
-- Pausa: con el perfil pausado, la funda, el QR y el enlace muestran un aviso y nada más.
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists paused boolean not null default false;

insert into public.reserved_handles (handle) values ('vayro'), ('liga'), ('calendario'), ('escanear'), ('qr'), ('pausado')
on conflict (handle) do nothing;

-- ---------------------------------------------------------------------------
-- Agenda: la tarjeta tal como la viste al guardarla, y en qué modo os conocisteis.
-- ---------------------------------------------------------------------------
alter table public.contacts add column if not exists card jsonb;
alter table public.contacts add column if not exists mode text not null default 'social';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'contacts_mode_check') then
    alter table public.contacts add constraint contacts_mode_check check (mode in ('social', 'night', 'business'));
  end if;
end $$;
create index if not exists contacts_owner_mode_met on public.contacts (owner_id, mode, met_on desc);

-- Al borrar una cuenta, su tarjeta también desaparece de las agendas ajenas.
create or replace function public.scrub_linked_contacts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.contacts
     set links = '{}'::jsonb, role = '', company = '', offers = '{}', seeks = '{}', card = null
   where linked_profile_id = old.id;
  return old;
end;
$$;

-- ---------------------------------------------------------------------------
-- Ligas Night: grupos de amigos que comparan cuánta gente nueva conocen en modo Night.
-- Solo se comparten totales. Nadie ve a quién ha conocido otro miembro.
-- ---------------------------------------------------------------------------
create table if not exists public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  -- Si quien la creó borra su cuenta, la liga sigue para los demás.
  owner_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.league_members (
  league_id uuid not null references public.leagues (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (league_id, profile_id)
);
create index if not exists league_members_profile on public.league_members (profile_id);

alter table public.leagues enable row level security;
alter table public.league_members enable row level security;

drop policy if exists "league_members: veo mis filas" on public.league_members;
create policy "league_members: veo mis filas" on public.league_members
  for select to authenticated using (profile_id = (select auth.uid()));

drop policy if exists "leagues: los miembros la ven" on public.leagues;
create policy "leagues: los miembros la ven" on public.leagues
  for select to authenticated using (
    exists (select 1 from public.league_members m where m.league_id = leagues.id and m.profile_id = (select auth.uid()))
  );
-- Crear, unirse y salir solo mediante las funciones de abajo.

create or replace function public.create_league(p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_id uuid;
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then
    return null;
  end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 40 then
    return null;
  end if;
  if (select count(*) from public.league_members where profile_id = v_uid) >= 10 then
    return 'limit';
  end if;
  loop
    -- Sin 0/O ni 1/I para que se pueda dictar en voz alta.
    v_code := (
      select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
      from generate_series(1, 6)
    );
    exit when not exists (select 1 from public.leagues where code = v_code);
  end loop;
  insert into public.leagues (name, code, owner_id) values (trim(p_name), v_code, v_uid) returning id into v_id;
  insert into public.league_members (league_id, profile_id) values (v_id, v_uid);
  return v_code;
end;
$$;

-- Devuelve: ok | already | invalid | full | limit
create or replace function public.join_league(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_league uuid;
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then
    return 'invalid';
  end if;
  select id into v_league from public.leagues where code = upper(trim(coalesce(p_code, '')));
  if v_league is null then
    return 'invalid';
  end if;
  if exists (select 1 from public.league_members where league_id = v_league and profile_id = v_uid) then
    return 'already';
  end if;
  if (select count(*) from public.league_members where league_id = v_league) >= 30 then
    return 'full';
  end if;
  if (select count(*) from public.league_members where profile_id = v_uid) >= 10 then
    return 'limit';
  end if;
  insert into public.league_members (league_id, profile_id) values (v_league, v_uid);
  return 'ok';
end;
$$;

create or replace function public.leave_league(p_league uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_next uuid;
begin
  delete from public.league_members where league_id = p_league and profile_id = v_uid;
  if not found then
    return;
  end if;
  select profile_id into v_next from public.league_members where league_id = p_league order by joined_at limit 1;
  if v_next is null then
    delete from public.leagues where id = p_league;
  else
    update public.leagues set owner_id = v_next where id = p_league and (owner_id = v_uid or owner_id is null);
  end if;
end;
$$;

-- Clasificación de una liga desde una fecha. Solo para sus miembros.
-- Puntos: personas guardadas en modo Night tras un toque, un QR escaneado o un intercambio aceptado.
-- Las añadidas a mano o desde un enlace no cuentan: hay que haberse visto en persona.
create or replace function public.league_ranking(p_league uuid, p_since date)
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
       and c.mode = 'night'
       and c.source in ('nfc', 'qr', 'exchange')
       and c.met_on >= p_since
     where m.league_id = p_league
     group by p.id, p.handle, p.display_name, p.photo_url
     order by points desc, nights desc, p.display_name;
end;
$$;

revoke execute on function public.create_league(text) from public, anon;
revoke execute on function public.join_league(text) from public, anon;
revoke execute on function public.leave_league(uuid) from public, anon;
revoke execute on function public.league_ranking(uuid, date) from public, anon;
grant execute on function public.create_league(text) to authenticated;
grant execute on function public.join_league(text) to authenticated;
grant execute on function public.leave_league(uuid) to authenticated;
grant execute on function public.league_ranking(uuid, date) to authenticated;
