alter table public.memberships
  add column hidden_from_new_work boolean not null default false;

create unique index memberships_one_active_household
on public.memberships (user_id) where removed_at is null;

create function private.is_household_owner(target uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships
    where household_id = target and user_id = auth.uid()
      and role = 'owner' and removed_at is null
  );
$$;
revoke all on function private.is_household_owner(uuid) from public;
grant execute on function private.is_household_owner(uuid) to authenticated;

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  email text not null check (char_length(email) between 3 and 254 and email = lower(btrim(email))),
  role public.household_role not null default 'adult' check (role = 'adult'),
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check ((accepted_at is null) = (accepted_by is null)),
  check (accepted_at is null or revoked_at is null)
);

create unique index invitations_one_pending_per_email
on public.invitations (household_id, email)
where accepted_at is null and revoked_at is null;

alter table public.invitations enable row level security;
revoke all on public.invitations from anon, authenticated;
grant select (id, household_id, email, role, expires_at, accepted_at, revoked_at, created_at)
on public.invitations to authenticated;

create policy "Owner reads invitations" on public.invitations
for select to authenticated using (private.is_household_owner(household_id));

create function public.issue_invitation(target uuid, address text, digest text, replacement uuid default null)
returns table (email text)
language plpgsql security definer
set search_path = ''
as $$
begin
  if not private.is_household_owner(target) then
    raise exception 'Household owner required' using errcode = '42501';
  end if;
  if replacement is null then
    return query
      insert into public.invitations as invitation (household_id, email, token_hash)
      values (target, lower(btrim(address)), digest)
      returning invitation.email;
  else
    return query
      update public.invitations as invitation
      set token_hash = digest, expires_at = now() + interval '7 days'
      where invitation.id = replacement and invitation.household_id = target
        and invitation.accepted_at is null and invitation.revoked_at is null
      returning invitation.email;
  end if;
end;
$$;

create function public.revoke_invitation(target uuid, invitation_id uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  if not private.is_household_owner(target) then
    raise exception 'Household owner required' using errcode = '42501';
  end if;
  update public.invitations set revoked_at = now()
  where id = invitation_id and household_id = target
    and accepted_at is null and revoked_at is null;
  return found;
end;
$$;

create function public.accept_invitation(digest text, member_name text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  verified_address text;
  invitation public.invitations;
begin
  select lower(email) into verified_address from auth.users
  where id = caller and email_confirmed_at is not null;
  if verified_address is null then return null; end if;

  perform pg_advisory_xact_lock(hashtextextended(caller::text, 0));
  select * into invitation from public.invitations where token_hash = digest for update;
  if not found or invitation.email <> verified_address or invitation.revoked_at is not null then
    return null;
  end if;

  if invitation.accepted_at is not null then
    if invitation.accepted_by = caller and private.is_active_member(invitation.household_id) then
      return invitation.household_id;
    end if;
    return null;
  end if;

  if invitation.expires_at <= now() or exists (
    select 1 from public.memberships
    where user_id = caller and removed_at is null and household_id <> invitation.household_id
  ) then
    return null;
  end if;

  insert into public.memberships (household_id, user_id, role, display_name)
  values (invitation.household_id, caller, invitation.role, btrim(member_name))
  on conflict (household_id, user_id)
  do update set removed_at = null, hidden_from_new_work = false, joined_at = now()
  where public.memberships.removed_at is not null;

  update public.invitations set accepted_at = now(), accepted_by = caller
  where id = invitation.id;
  return invitation.household_id;
end;
$$;

create function public.manage_adult(target uuid, person uuid, operation text)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  if not private.is_household_owner(target) then
    raise exception 'Household owner required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(person::text, 0));
  case operation
    when 'remove' then
      update public.memberships set removed_at = now()
      where household_id = target and user_id = person and role = 'adult'
        and removed_at is null;
    when 'hide', 'show' then
      update public.memberships set hidden_from_new_work = (operation = 'hide')
      where household_id = target and user_id = person and role = 'adult'
        and removed_at is not null;
    else
      return false;
  end case;
  return found;
end;
$$;

revoke all on function public.issue_invitation(uuid, text, text, uuid) from public;
revoke all on function public.revoke_invitation(uuid, uuid) from public;
revoke all on function public.accept_invitation(text, text) from public;
revoke all on function public.manage_adult(uuid, uuid, text) from public;
grant execute on function public.issue_invitation(uuid, text, text, uuid) to authenticated;
grant execute on function public.revoke_invitation(uuid, uuid) to authenticated;
grant execute on function public.accept_invitation(text, text) to authenticated;
grant execute on function public.manage_adult(uuid, uuid, text) to authenticated;
