create or replace function private.due_meeting_reminders()
returns table (
  household_id uuid, user_id uuid, meeting_at timestamptz, review_week date,
  email text, kind text, delivery_key text, revision integer
)
language sql stable
set search_path = ''
as $$
  with schedules as (
    select h.id, h.meeting_day, h.meeting_time, h.meeting_revision,
      m.user_id, u.email::text as email
    from public.households h
    join public.memberships m on m.household_id = h.id and m.removed_at is null
    join auth.users u on u.id = m.user_id and u.email_confirmed_at is not null and u.email is not null
  ), occurrences as (
    select schedule.*, next.local_start, next.local_start at time zone 'Asia/Jakarta' as instant
    from schedules schedule
    cross join lateral (
      select ((now() at time zone 'Asia/Jakarta')::date + offsets.days + schedule.meeting_time) as local_start
      from generate_series(0, 7) as offsets(days)
      where extract(isodow from (now() at time zone 'Asia/Jakarta')::date + offsets.days) = schedule.meeting_day
        and (now() at time zone 'Asia/Jakarta')::date + offsets.days + schedule.meeting_time > now() at time zone 'Asia/Jakarta'
      order by offsets.days
      limit 1
    ) next
  )
  select occurrence.id, occurrence.user_id, occurrence.instant,
    date_trunc('week', occurrence.local_start)::date - 7, occurrence.email,
    'calendar-request', 'calendar:' || occurrence.meeting_revision::text, occurrence.meeting_revision
  from occurrences occurrence
  union all
  select schedule.id, schedule.user_id, prior.meeting_at,
    date_trunc('week', prior.meeting_at at time zone 'Asia/Jakarta')::date - 7, schedule.email,
    'calendar-cancel', 'calendar:' || schedule.meeting_revision::text, schedule.meeting_revision
  from schedules schedule
  cross join lateral (
    select delivery.kind, delivery.meeting_at
    from private.meeting_reminder_deliveries delivery
    where delivery.household_id = schedule.id and delivery.user_id = schedule.user_id
      and delivery.kind in ('calendar-request', 'calendar-cancel')
      and delivery.state in ('sending', 'sent', 'uncertain')
      and delivery.revision < schedule.meeting_revision
    order by delivery.revision desc
    limit 1
  ) prior
  where schedule.meeting_time is null and prior.kind = 'calendar-request'
  union all
  select occurrence.id, occurrence.user_id, occurrence.instant,
    date_trunc('week', occurrence.local_start)::date - 7, occurrence.email,
    'reminder',
    'reminder:' || occurrence.meeting_revision::text || ':' || occurrence.instant::text,
    occurrence.meeting_revision
  from occurrences occurrence
  where occurrence.meeting_time is not null
    and occurrence.instant > now()
    and occurrence.instant <= now() + interval '1 hour'
    and not exists (
      select 1
      from public.meeting_recaps recap
      where recap.household_id = occurrence.id
        and recap.week_start = date_trunc('week', occurrence.local_start)::date - 7
    );
$$;
