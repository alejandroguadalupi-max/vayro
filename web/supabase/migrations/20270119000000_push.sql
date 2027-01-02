-- Vayro · notificaciones push en el móvil (también con la web cerrada).
-- Ejecutar DESPUÉS de 20270118000000_grupo_videos_avisos.sql. Es idempotente.
--
-- Cómo funciona: cada aviso nuevo (tabla notifications) llama a la web (/api/push) con su id,
-- y la web lo manda como notificación a los móviles de esa persona. La foto de grupo sorpresa
-- la lanza un proceso que corre cada minuto, aunque nadie tenga la web abierta.

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- 1. Móviles suscritos. Solo el servidor los lee y escribe.
-- ---------------------------------------------------------------------------
create table if not exists public.push_subs (
  endpoint text primary key check (char_length(endpoint) <= 1000 and endpoint like 'https://%'),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index if not exists push_subs_profile on public.push_subs (profile_id);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;

-- Cada aviso se manda una sola vez.
alter table public.notifications add column if not exists pushed_at timestamptz;

-- Dirección de la web (cámbiala aquí si pasas a tu propio dominio).
create table if not exists public.app_config (
  key text primary key,
  value text not null
);
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;
insert into public.app_config (key, value) values ('site_url', 'https://vayro-kappa.vercel.app')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Aviso nuevo → push. Si algo falla, el aviso se guarda igual.
-- ---------------------------------------------------------------------------
create or replace function public.vy_push_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  site text;
begin
  select c.value into site from public.app_config c where c.key = 'site_url';
  if site is null or not exists (select 1 from public.push_subs s where s.profile_id = new.profile_id) then
    return new;
  end if;
  perform net.http_post(
    url := site || '/api/push',
    body := jsonb_build_object('id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
  return new;
exception when others then
  return new;
end;
$$;

drop trigger if exists notifications_push on public.notifications;
create trigger notifications_push after insert on public.notifications
  for each row execute function public.vy_push_notify();

-- ---------------------------------------------------------------------------
-- 3. Cada minuto: la foto de grupo sorpresa a los grupos a los que les toca, y el aviso del MVP.
-- ---------------------------------------------------------------------------
create or replace function public.group_moment_cron()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n date := public.vy_party_today();
begin
  insert into public.notifications (profile_id, kind, title, body, href)
  select gv.profile_id, 'reminder', 'Foto de grupo, ahora',
         'Tenéis 15 minutos: juntaos y sacad la foto de ' || l.name || '.',
         '/grupo?g=' || l.code || '&n=' || n::text || '&foto=1'
    from public.group_votes gv
    join public.leagues l on l.id = gv.league_id
   where gv.night = n and gv.venue_id is not null
     and now() between public.group_moment_at(gv.league_id, n) and public.group_moment_at(gv.league_id, n) + interval '15 minutes'
     and (select count(*) from public.group_votes y where y.league_id = gv.league_id and y.night = n and y.venue_id is not null) >= 2
  on conflict do nothing;

  -- Al día siguiente a mediodía: «vota al MVP de anoche» a los que salieron (una vez).
  if extract(hour from now() at time zone 'Atlantic/Canary') between 12 and 21 then
    insert into public.notifications (profile_id, kind, title, body, href)
    select gv.profile_id, 'reminder', 'Vota al MVP de anoche',
           '¿Quién lo petó en ' || l.name || '? Vota antes de que desaparezca la noche.',
           '/grupo?g=' || l.code || '&n=' || (n - 1)::text || '#mvp'
      from public.group_votes gv
      join public.leagues l on l.id = gv.league_id
     where gv.night = n - 1 and gv.venue_id is not null
       and (select count(*) from public.group_votes y where y.league_id = gv.league_id and y.night = n - 1 and y.venue_id is not null) >= 2
       and not exists (select 1 from public.group_mvp mv where mv.league_id = gv.league_id and mv.night = n - 1 and mv.voter_id = gv.profile_id)
    on conflict do nothing;
  end if;
end;
$$;

revoke execute on function public.group_moment_cron() from public, anon, authenticated;
revoke execute on function public.vy_push_notify() from public, anon, authenticated;

select cron.schedule('vayro-foto-grupo', '* * * * *', 'select public.group_moment_cron()');

notify pgrst, 'reload schema';
