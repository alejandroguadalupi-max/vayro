-- Vayro: RRPP (relaciones públicas). Cada RRPP tiene su enlace (/r/CODIGO); la gente que entra
-- por él queda ligada a ese RRPP, y cuando pulsa "Entradas" va al enlace de venta de ese RRPP.
-- Se puede ejecutar varias veces. Requiere 20270111000000_fiestas_y_chats.sql.

-- RRPP. Los da de alta el equipo desde el SQL Editor (ver ejemplos al final).
create table if not exists public.promoters (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 2 and 60),
  code text not null unique check (code ~ '^[A-Z0-9]{3,12}$'),
  commission_pct numeric(5, 2) not null default 0 check (commission_pct between 0 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.promoters enable row level security;
drop policy if exists promoters_own on public.promoters;
create policy promoters_own on public.promoters for select to authenticated using (profile_id = auth.uid());
revoke insert, update, delete on public.promoters from anon, authenticated;
grant select on public.promoters to authenticated;

-- El enlace de venta de cada RRPP para cada discoteca (el de su ticketera, con su código).
create table if not exists public.promoter_links (
  promoter_id uuid not null references public.promoters (id) on delete cascade,
  venue_id text not null references public.venues (id) on delete cascade,
  url text not null check (url ~ '^https://[^[:space:]]+$' and char_length(url) <= 400),
  primary key (promoter_id, venue_id)
);
alter table public.promoter_links enable row level security;
revoke all on public.promoter_links from anon, authenticated;

-- Quién llegó por qué RRPP (el primero manda). Solo el servidor escribe.
create table if not exists public.referrals (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  promoter_id uuid not null references public.promoters (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists referrals_promoter on public.referrals (promoter_id, created_at);
alter table public.referrals enable row level security;
revoke all on public.referrals from anon, authenticated;

-- Cada vez que alguien pulsa "Entradas".
create table if not exists public.ticket_clicks (
  id bigint generated always as identity primary key,
  profile_id uuid references public.profiles (id) on delete set null,
  venue_id text not null references public.venues (id) on delete cascade,
  night date,
  promoter_id uuid references public.promoters (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ticket_clicks_promoter on public.ticket_clicks (promoter_id, created_at);
create index if not exists ticket_clicks_venue on public.ticket_clicks (venue_id, created_at);
alter table public.ticket_clicks enable row level security;
revoke all on public.ticket_clicks from anon, authenticated;

-- Panel del RRPP: solo totales, nunca nombres de la gente.
create or replace function public.promoter_stats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with p as (select * from public.promoters where profile_id = auth.uid() and auth.uid() is not null limit 1)
  select case when not exists (select 1 from p) then null else jsonb_build_object(
    'name', (select name from p),
    'code', (select code from p),
    'commission', (select commission_pct from p),
    'people', (select count(*) from public.referrals r, p where r.promoter_id = p.id),
    'people_30', (select count(*) from public.referrals r, p where r.promoter_id = p.id and r.created_at > now() - interval '30 days'),
    'clicks_30', (select count(*) from public.ticket_clicks c, p where c.promoter_id = p.id and c.created_at > now() - interval '30 days'),
    'by_venue', coalesce((
      select jsonb_agg(jsonb_build_object('venue', x.name, 'clicks', x.n) order by x.n desc)
        from (select v.name, count(*) as n
                from public.ticket_clicks c join p on c.promoter_id = p.id
                join public.venues v on v.id = c.venue_id
               where c.created_at > now() - interval '30 days'
               group by v.name) x), '[]'::jsonb),
    'going', coalesce((
      select jsonb_agg(jsonb_build_object('night', y.night, 'venue', y.name, 'people', y.n) order by y.night, y.n desc)
        from (select pl.night, v.name, count(*) as n
                from public.plans pl
                join public.referrals r on r.profile_id = pl.profile_id
                join p on r.promoter_id = p.id
                join public.venues v on v.id = pl.venue_id
               where pl.night between current_date - 1 and current_date + 6
               group by pl.night, v.name) y), '[]'::jsonb),
    'links', coalesce((
      select jsonb_agg(jsonb_build_object('venue', v.name) order by v.name)
        from public.promoter_links l join p on l.promoter_id = p.id
        join public.venues v on v.id = l.venue_id), '[]'::jsonb)
  ) end;
$$;
revoke execute on function public.promoter_stats() from public, anon;
grant execute on function public.promoter_stats() to authenticated;

notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------------
-- Cómo dar de alta un RRPP (cámbialo por lo real):
--
-- 1) El RRPP (código en MAYÚSCULAS y números, 3 a 12). profile_id es opcional: si tiene cuenta
--    en Vayro, pon su id para que vea su panel en /rrpp.
-- insert into public.promoters (name, code, commission_pct, profile_id)
-- values ('Nombre del RRPP', 'CARLOS', 10, (select id from public.profiles where handle = 'su_usuario'));
--
-- 2) Su enlace de venta para una discoteca (el de la ticketera con su código de RRPP):
-- insert into public.promoter_links (promoter_id, venue_id, url)
-- values ((select id from public.promoters where code = 'CARLOS'), 'vy:5e0f1d00-0000-4000-8000-000000000001', 'https://…');
--
-- Su enlace para compartir es: https://TU-DOMINIO/r/CARLOS
-- ---------------------------------------------------------------------------
