-- Vayro: detalles de la fiesta de cada noche y "a dónde va" en los chats.
-- Se puede ejecutar varias veces. Requiere 20270110000000_estados_privacidad_lpa.sql.

-- ---------------------------------------------------------------------------
-- 1. La fiesta de cada noche: por día de la semana (se repite) o para una fecha concreta.
--    Lo rellena el equipo (o la discoteca) desde el SQL Editor; la app solo lo lee.
--    weekday: 1 = lunes … 7 = domingo (como isodow). Si hay fila con fecha, manda sobre la semanal.
-- ---------------------------------------------------------------------------
create table if not exists public.venue_nights (
  id uuid primary key default gen_random_uuid(),
  venue_id text not null references public.venues (id) on delete cascade,
  weekday smallint check (weekday between 1 and 7),
  night date,
  title text not null check (char_length(title) between 2 and 60),
  blurb text not null default '' check (char_length(blurb) <= 240),
  music text not null default '' check (char_length(music) <= 60),
  starts text not null default '' check (char_length(starts) <= 20),
  price text not null default '' check (char_length(price) <= 30),
  created_at timestamptz not null default now(),
  check (weekday is not null or night is not null)
);
create index if not exists venue_nights_venue on public.venue_nights (venue_id);
alter table public.venue_nights enable row level security;
drop policy if exists venue_nights_read on public.venue_nights;
create policy venue_nights_read on public.venue_nights for select to authenticated using (true);
revoke insert, update, delete on public.venue_nights from anon, authenticated;
grant select on public.venue_nights to authenticated;

-- Ejemplo (cámbialo por lo real antes de usarlo):
-- insert into public.venue_nights (venue_id, weekday, title, blurb, music, starts, price) values
--   ('vy:5e0f1d00-0000-4000-8000-000000000001', 6, 'Sábado en Sentido', 'Tres plantas, cada una con su música.', 'House · reggaetón', '00:00', 'Desde 15 €');

-- ---------------------------------------------------------------------------
-- 2. A dónde va la gente con la que tienes chat (la próxima noche que sale, esta semana).
--    Se ve si va "con mi nombre", o "solo mi Liga" y sois de la misma liga. En incógnito, nunca.
-- ---------------------------------------------------------------------------
create or replace function public.chat_plans(p_from date, p_to date)
returns table (other_id uuid, night date, venue_id text, venue text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (o.other) o.other, pl.night, v.id, v.name
    from (
      select case when c.a_id = auth.uid() then c.b_id else c.a_id end as other
        from public.chats c
       where auth.uid() is not null and (c.a_id = auth.uid() or c.b_id = auth.uid())
    ) o
    join public.plans pl on pl.profile_id = o.other
    join public.venues v on v.id = pl.venue_id
   where pl.night between p_from and least(p_to, p_from + 13)
     and (pl.visibility = 'all' or (pl.visibility = 'friends' and public.vy_league_mates(auth.uid(), o.other)))
     and not public.vy_blocked(auth.uid(), o.other)
   order by o.other, pl.night;
$$;
revoke execute on function public.chat_plans(date, date) from public, anon;
grant execute on function public.chat_plans(date, date) to authenticated;

notify pgrst, 'reload schema';
