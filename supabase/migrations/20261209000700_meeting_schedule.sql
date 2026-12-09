alter table public.households
  add column meeting_day smallint check (meeting_day between 1 and 7),
  add column meeting_time time check (
    meeting_time is null or (meeting_day is not null and meeting_time < time '24:00'
    and extract(second from meeting_time) = 0)
  ),
  add column meeting_revision integer not null default 0;

create function public.set_meeting_schedule(
  target uuid, meeting_weekday smallint, local_meeting_time time
)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  if not private.is_household_owner(target) then
    raise exception 'Household owner required' using errcode = '42501';
  end if;
  update public.households
  set meeting_day = meeting_weekday, meeting_time = local_meeting_time,
      meeting_revision = meeting_revision + 1
  where id = target and (meeting_day, meeting_time) is distinct from (meeting_weekday, local_meeting_time);
  return true;
end;
$$;

revoke all on function public.set_meeting_schedule(uuid, smallint, time) from public;
grant execute on function public.set_meeting_schedule(uuid, smallint, time) to authenticated;
