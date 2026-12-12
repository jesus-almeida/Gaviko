-- Datos compartidos de la pareja, con seguridad por fila.
create schema if not exists private;

create table public.couples (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  display_name text not null
);
create index members_couple_id_idx on public.members (couple_id);

create function private.my_couple() returns uuid
language sql stable security definer set search_path = ''
as $$ select couple_id from public.members where user_id = (select auth.uid()) $$;

revoke all on function private.my_couple() from public;
grant usage on schema private to authenticated;
grant execute on function private.my_couple() to authenticated;

create table public.items (
  couple_id uuid not null default private.my_couple() references public.couples (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 80),
  kind text not null check (kind in ('week', 'expense', 'fare_config', 'week_state', 'event', 'note', 'photo')),
  data jsonb not null default '{}' check (octet_length(data::text) <= 20000),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  primary key (couple_id, id)
);

-- Gana el cambio más reciente; un reloj adelantado no puede imponerse para siempre.
create function private.items_last_write_wins() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.updated_at > now() + interval '5 minutes' then
    new.updated_at := now();
  end if;
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  return new;
end $$;

create trigger items_lww before insert or update on public.items
for each row execute function private.items_last_write_wins();

alter table public.couples enable row level security;
alter table public.members enable row level security;
alter table public.items enable row level security;

revoke all on public.couples, public.members, public.items from anon, authenticated;
grant select on public.couples, public.members to authenticated;
grant select, insert, update on public.items to authenticated;

create policy "ver mi pareja" on public.couples for select to authenticated
  using (id = (select private.my_couple()));
create policy "ver miembros" on public.members for select to authenticated
  using (couple_id = (select private.my_couple()));
create policy "leer" on public.items for select to authenticated
  using (couple_id = (select private.my_couple()));
create policy "crear" on public.items for insert to authenticated
  with check (couple_id = (select private.my_couple()));
create policy "editar" on public.items for update to authenticated
  using (couple_id = (select private.my_couple()))
  with check (couple_id = (select private.my_couple()));

alter publication supabase_realtime add table public.items;

-- Fotos privadas: cada pareja solo accede a su carpeta.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 3145728, array['image/webp', 'image/jpeg']);

create policy "fotos leer" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select private.my_couple())::text);
create policy "fotos subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select private.my_couple())::text);
create policy "fotos borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select private.my_couple())::text);

insert into public.couples (name) values ('Gaviko');

-- Aviso del advisor: la función del event trigger no debe ser invocable por la API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
