-- Vayro · dos modos (Night y Business), frase propia en cada modo y el juego de Night.
-- Night absorbe todo lo que era Social. Se puede ejecutar entera en el SQL Editor. Es idempotente.

-- Frase de cabecera distinta para cada modo: {"night": "...", "business": "..."}
alter table public.profiles add column if not exists taglines jsonb not null default '{}'::jsonb;

-- Juego de Night «¿Cuánto coincidimos?»: [{"a": "Playa", "b": "Montaña", "pick": 0}, ...]
alter table public.profiles add column if not exists game jsonb not null default '[]'::jsonb;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_game_len') then
    alter table public.profiles add constraint profiles_game_len check (jsonb_typeof(game) = 'array' and jsonb_array_length(game) <= 8);
  end if;
end $$;

-- La frase antigua pasa a ser la de Night si aún no había una.
update public.profiles
   set taglines = jsonb_set(taglines, '{night}', to_jsonb(tagline))
 where tagline <> '' and not (taglines ? 'night');

-- Social desaparece: todo lo que estaba en Social pasa a Night.
update public.profiles set default_view = 'night' where default_view = 'social';
update public.profiles set view_override = jsonb_set(view_override, '{view}', '"night"')
 where view_override is not null and view_override ->> 'view' = 'social';
update public.profiles
   set schedule = coalesce((
     select jsonb_agg(case when r ->> 'view' = 'social' then jsonb_set(r, '{view}', '"night"') else r end)
       from jsonb_array_elements(schedule) r
   ), '[]'::jsonb)
 where schedule::text like '%"social"%';
alter table public.profiles alter column default_view set default 'night';

-- Las solicitudes pueden enviar la tarjeta de Night o de Business.
alter table public.exchange_requests drop constraint if exists exchange_requests_view_check;
alter table public.exchange_requests add constraint exchange_requests_view_check check (view in ('social', 'night', 'business'));
