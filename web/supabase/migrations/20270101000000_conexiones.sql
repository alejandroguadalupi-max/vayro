-- Vayro · interés mutuo privado y avisos dentro de la web.
-- Se puede ejecutar entera en el SQL Editor. Es idempotente.

-- ---------------------------------------------------------------------------
-- Avisos (notificaciones internas). Solo el destinatario los ve.
-- Se crean desde el servidor (clave de servicio) o desde funciones SECURITY DEFINER.
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('request', 'accepted', 'mutual', 'play', 'memory', 'achievement', 'reminder', 'system')),
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 300),
  href text not null default '' check (char_length(href) <= 200 and (href = '' or href like '/%')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_profile_created on public.notifications (profile_id, created_at desc);
create index if not exists notifications_unread on public.notifications (profile_id) where read_at is null;
alter table public.notifications enable row level security;

drop policy if exists "notifications: el dueño lee" on public.notifications;
create policy "notifications: el dueño lee" on public.notifications
  for select to authenticated using (profile_id = (select auth.uid()));
drop policy if exists "notifications: el dueño marca leídas" on public.notifications;
create policy "notifications: el dueño marca leídas" on public.notifications
  for update to authenticated using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));
drop policy if exists "notifications: el dueño borra" on public.notifications;
create policy "notifications: el dueño borra" on public.notifications
  for delete to authenticated using (profile_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Interés privado: «me gustaría volver a verte». Nadie ve quién le ha marcado.
-- Solo cuando es mutuo, los dos reciben un aviso.
-- ---------------------------------------------------------------------------
create table if not exists public.interests (
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create index if not exists interests_to on public.interests (to_id);
alter table public.interests enable row level security;

-- Cada uno solo ve los intereses que ha marcado él (nunca los que ha recibido).
drop policy if exists "interests: veo los míos" on public.interests;
create policy "interests: veo los míos" on public.interests
  for select to authenticated using (from_id = (select auth.uid()));
drop policy if exists "interests: retiro el mío" on public.interests;
create policy "interests: retiro el mío" on public.interests
  for delete to authenticated using (from_id = (select auth.uid()));

-- Marcar interés. Devuelve true si es mutuo. Solo se puede marcar a alguien que tienes en la agenda
-- (os habéis conocido de verdad) y que no te ha bloqueado.
create or replace function public.mark_interest(p_to uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  mutual boolean;
  my_name text;
  their_name text;
begin
  if me is null or p_to is null or p_to = me then
    return false;
  end if;
  if not exists (select 1 from public.contacts c where c.owner_id = me and c.linked_profile_id = p_to) then
    raise exception 'not_connected';
  end if;
  if exists (select 1 from public.blocks b where b.owner_id = p_to and b.blocked_profile_id = me) then
    return false;
  end if;
  -- Límite anti-abuso: 30 al día.
  if (select count(*) from public.interests i where i.from_id = me and i.created_at > now() - interval '1 day') >= 30 then
    raise exception 'rate_limited';
  end if;

  insert into public.interests (from_id, to_id) values (me, p_to) on conflict do nothing;
  if not found then
    -- Ya estaba marcado: no se repiten avisos.
    return exists (select 1 from public.interests i where i.from_id = p_to and i.to_id = me);
  end if;

  mutual := exists (select 1 from public.interests i where i.from_id = p_to and i.to_id = me);
  if mutual then
    select coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) into my_name from public.profiles p where p.id = me;
    select coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) into their_name from public.profiles p where p.id = p_to;
    insert into public.notifications (profile_id, kind, title, body, href)
    values
      (me, 'mutual', 'Es mutuo con ' || their_name, 'Los dos queréis volver a veros. Escríbele: ahora ya lo sabéis.', '/contactos?mutuo=1'),
      (p_to, 'mutual', 'Es mutuo con ' || my_name, 'Los dos queréis volver a veros. Escríbele: ahora ya lo sabéis.', '/contactos?mutuo=1');
  end if;
  return mutual;
end;
$$;

-- Lista de personas con las que el interés es mutuo (solo las mías).
create or replace function public.my_mutuals()
returns table (profile_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select i.to_id
    from public.interests i
    join public.interests j on j.from_id = i.to_id and j.to_id = i.from_id
   where i.from_id = auth.uid();
$$;

revoke execute on function public.mark_interest(uuid) from public, anon;
revoke execute on function public.my_mutuals() from public, anon;
grant execute on function public.mark_interest(uuid) to authenticated;
grant execute on function public.my_mutuals() to authenticated;
