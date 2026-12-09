create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create type public.household_role as enum ('owner', 'adult');

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (created_by)
);

create table public.memberships (
  household_id uuid not null references public.households(id),
  user_id uuid not null references auth.users(id),
  role public.household_role not null,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  joined_at timestamptz not null default now(),
  removed_at timestamptz,
  primary key (household_id, user_id)
);

create function private.is_active_member(target uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships
    where household_id = target and user_id = auth.uid() and removed_at is null
  );
$$;
revoke all on function private.is_active_member(uuid) from public;
grant execute on function private.is_active_member(uuid) to authenticated;

alter table public.households enable row level security;
alter table public.memberships enable row level security;

revoke all on public.households, public.memberships from anon, authenticated;
grant select on public.households, public.memberships to authenticated;

create policy "Active adults read their households" on public.households
for select to authenticated using (private.is_active_member(id));

create policy "Active adults read their memberships" on public.memberships
for select to authenticated using (private.is_active_member(household_id));

create function public.create_household(household_name text, owner_name text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  household uuid;
begin
  if caller is null or not exists (
    select 1 from auth.users where id = caller and email_confirmed_at is not null
  ) then
    raise exception 'Verified adult account required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(caller::text, 0));
  select id into household from public.households where created_by = caller;
  if found then
    return household;
  end if;

  if exists (
    select 1 from public.memberships where user_id = caller and removed_at is null
  ) then
    raise exception 'Account already belongs to a household' using errcode = '23514';
  end if;

  insert into public.households (name, created_by)
  values (btrim(household_name), caller) returning id into household;
  insert into public.memberships (household_id, user_id, role, display_name)
  values (household, caller, 'owner', btrim(owner_name));
  return household;
end;
$$;

revoke all on function public.create_household(text, text) from public;
grant execute on function public.create_household(text, text) to authenticated;
