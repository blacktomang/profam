create table public.child_profiles (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  assigned_to uuid not null,
  created_at timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, assigned_to)
    references public.memberships(household_id, user_id)
);

alter table public.child_profiles enable row level security;
revoke all on public.child_profiles from anon, authenticated;
grant select on public.child_profiles to authenticated;
create policy "Active adults read child profiles" on public.child_profiles
for select to authenticated using (private.is_active_member(household_id));

create function private.is_assigned_adult(target uuid, child uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.is_active_member(target) and exists (
    select 1 from public.child_profiles
    where household_id = target and id = child and assigned_to = auth.uid()
  );
$$;
revoke all on function private.is_assigned_adult(uuid, uuid) from public;

create function public.manage_child(target uuid, child uuid, operation text, child_name text, adult uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  if operation = 'rename' then
    perform 1 from public.memberships
    where household_id = target and user_id = auth.uid() and removed_at is null
    for share;
    if not found then
      raise exception 'Active adult required' using errcode = '42501';
    end if;
    update public.child_profiles set display_name = btrim(child_name)
    where household_id = target and id = child and assigned_to = auth.uid();
    return found;
  end if;

  if operation not in ('add', 'assign') or operation is null then
    return false;
  end if;
  if not private.is_household_owner(target) then
    raise exception 'Household owner required' using errcode = '42501';
  end if;
  perform 1 from public.memberships
  where household_id = target and user_id = adult and removed_at is null
  for share;
  if not found then return false; end if;

  if operation = 'add' then
    insert into public.child_profiles (household_id, display_name, assigned_to)
    values (target, btrim(child_name), adult);
  else
    update public.child_profiles set assigned_to = adult
    where household_id = target and id = child;
  end if;
  return found;
end;
$$;
revoke all on function public.manage_child(uuid, uuid, text, text, uuid) from public;
grant execute on function public.manage_child(uuid, uuid, text, text, uuid) to authenticated;
