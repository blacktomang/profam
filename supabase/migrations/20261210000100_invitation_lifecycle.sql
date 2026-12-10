-- Lock the same household before deciding on any invitation or membership transition.
create function private.lock_invitation_owner(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_household_owner(target) then
    raise exception 'Household owner required' using errcode = '42501';
  end if;
  perform 1 from public.households where id = target for no key update;
end;
$$;
revoke all on function private.lock_invitation_owner(uuid) from public, anon, authenticated;

update public.invitations i set revoked_at = now()
from public.memberships m join auth.users u on u.id = m.user_id
where m.household_id = i.household_id and lower(u.email) = i.email
  and i.accepted_at is null and i.revoked_at is null
  and (m.removed_at is null or i.created_at <= m.removed_at);

alter function public.accept_invitation(text,text) set schema private;
revoke all on function private.accept_invitation(text,text) from public, anon, authenticated;
create function public.accept_invitation(digest text, member_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  select i.household_id into target from public.invitations i
    join auth.users u on u.id = auth.uid() and lower(u.email) = i.email and u.email_confirmed_at is not null
    where i.token_hash = digest;
  if target is null then return null; end if;
  perform 1 from public.households where id = target for no key update;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  if exists (select from public.invitations i where i.token_hash=digest and i.accepted_at is null
    and (i.expires_at <= clock_timestamp() or exists (select from public.memberships m
      where m.household_id=target and m.user_id=auth.uid() and i.created_at <= m.removed_at)))
    then return null; end if;
  return private.accept_invitation(digest,member_name);
end;
$$;

create or replace function public.manage_adult(target uuid, person uuid, operation text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform private.lock_invitation_owner(target);
  perform pg_advisory_xact_lock(hashtextextended(person::text, 0));
  if operation = 'remove' then
    update public.memberships set removed_at=clock_timestamp()
      where household_id=target and user_id=person and role='adult' and removed_at is null;
    if not found then return false; end if;
    update public.invitations set revoked_at=clock_timestamp()
      where household_id=target and email=(select lower(email) from auth.users where id=person)
        and revoked_at is null and accepted_at is null;
    return true;
  end if;
  if operation in ('hide','show') then
    update public.memberships set hidden_from_new_work=(operation='hide')
      where household_id=target and user_id=person and role='adult' and removed_at is not null;
    return found;
  end if;
  return false;
end;
$$;

drop function public.revoke_invitation(uuid,uuid);
create function public.revoke_invitation(target uuid, invitation_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.lock_invitation_owner(target);
  if exists (select from public.invitations where id = invitation_id and household_id = target and accepted_at is not null)
    then return 'already_joined'; end if;
  update public.invitations set revoked_at = clock_timestamp()
    where id = invitation_id and household_id = target and revoked_at is null and accepted_at is null;
  if found then return 'canceled'; end if;
  return 'unavailable';
end;
$$;

drop function public.issue_invitation(uuid,text,text,uuid);
revoke all on function public.revoke_invitation(uuid,uuid), public.accept_invitation(text,text), public.manage_adult(uuid,uuid,text) from public, anon;
grant execute on function public.revoke_invitation(uuid,uuid), public.accept_invitation(text,text), public.manage_adult(uuid,uuid,text) to authenticated;

alter table public.invitations add column failure_key uuid, add column failed_at timestamptz;
grant select(failed_at) on public.invitations to authenticated;

create function private.valid_mailbox(address text) returns boolean
language sql immutable strict set search_path = '' as $$
 select char_length(address) <= 254 and char_length(split_part(address,'@',1)) <= 64
   and address ~ '^[a-z0-9_+''-]+([.][a-z0-9_+''-]+)*@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?[.])+[a-z]{2,63}$'
$$;
update public.invitations set revoked_at = now() where accepted_at is null and revoked_at is null
  and not private.valid_mailbox(email);
create index invitation_dispatch_history on public.invitations(household_id,created_at desc);

create function public.issue_invitation(target uuid, address text, digest text, replacement uuid, receipt uuid)
returns table(status text, email text, deadline timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  mailbox text := lower(btrim(address));
  prior public.invitations;
  checked_at timestamptz;
  quota_time timestamptz;
begin
  perform private.lock_invitation_owner(target);
  checked_at := clock_timestamp();
  if replacement is not null then
    select i.email into mailbox from public.invitations i where i.id = replacement and i.household_id = target;
  end if;
  if mailbox is null or not private.valid_mailbox(mailbox) or receipt is null then
    return query select 'invalid',null::text,null::timestamptz; return;
  end if;
  if exists (select from public.memberships m join auth.users u on u.id=m.user_id
    where m.household_id=target and m.removed_at is null and lower(u.email)=mailbox) then
    return query select 'member',mailbox,null::timestamptz; return;
  end if;
  select i.* into prior from public.invitations i where i.household_id=target and i.email=mailbox
    and i.accepted_at is null order by i.created_at desc limit 1;
  if prior.expires_at > checked_at then
    return query select 'cooldown',mailbox,prior.expires_at; return;
  end if;
  select i.created_at + interval '24 hours' into quota_time from public.invitations i
    where i.household_id=target and i.created_at > checked_at - interval '24 hours'
    order by i.created_at desc offset 19 limit 1;
  if found then return query select 'quota',mailbox,quota_time; return; end if;
  update public.invitations i set revoked_at=checked_at where i.household_id=target and i.email=mailbox
    and i.revoked_at is null and i.accepted_at is null;
  insert into public.invitations(household_id,email,token_hash,failure_key,created_at,expires_at)
    values(target,mailbox,digest,receipt,checked_at,checked_at + interval '7 days');
  return query select 'issued',mailbox,checked_at + interval '7 days';
end;
$$;

-- The receipt never leaves the issuing server or enters an email.
create function public.fail_invitation_delivery(target uuid, receipt uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare deadline timestamptz;
begin
  perform 1 from public.households where id=target for no key update;
  update public.invitations set revoked_at=clock_timestamp(), failed_at=clock_timestamp(),
    expires_at=clock_timestamp()+interval '5 minutes', failure_key=null
    where household_id=target and failure_key=receipt and revoked_at is null and accepted_at is null
    returning expires_at into deadline;
  return deadline;
end;
$$;
revoke all on function public.issue_invitation(uuid,text,text,uuid,uuid), public.fail_invitation_delivery(uuid,uuid) from public,anon,authenticated;
grant execute on function public.issue_invitation(uuid,text,text,uuid,uuid) to authenticated;
grant execute on function public.fail_invitation_delivery(uuid,uuid) to service_role;
