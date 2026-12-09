create table private.meeting_reminder_deliveries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  user_id uuid not null references auth.users(id),
  meeting_at timestamptz not null,
  kind text not null check (kind in ('reminder', 'calendar-request', 'calendar-cancel')),
  delivery_key text not null,
  revision integer not null,
  attempts integer not null default 1,
  send_attempts integer not null default 0,
  lease_until timestamptz not null default (now() + interval '2 minutes'),
  state text not null default 'claimed' check (
    state in ('claimed', 'sending', 'retry', 'sent', 'uncertain', 'skipped')
  ),
  retry_after timestamptz,
  unique (household_id, user_id, delivery_key)
);

create function private.due_meeting_reminders()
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
  where schedule.meeting_time is null and prior.kind = 'calendar-request';
$$;
revoke all on function private.due_meeting_reminders() from public;

create function public.claim_meeting_reminders()
returns table (id uuid, attempt integer)
language sql security definer
set search_path = ''
as $$
  with expired_sends as (
    update private.meeting_reminder_deliveries
    set state = 'uncertain'
    where state = 'sending' and lease_until <= now()
  )
  insert into private.meeting_reminder_deliveries as delivery (household_id, user_id, meeting_at, kind, delivery_key, revision)
  select due.household_id, due.user_id, due.meeting_at, due.kind, due.delivery_key, due.revision
  from private.due_meeting_reminders() due
  left join private.meeting_reminder_deliveries prior
    using (household_id, user_id, delivery_key)
  where prior.id is null
    or (prior.state = 'retry' and prior.retry_after <= now() and prior.send_attempts < 3)
    or (prior.state = 'claimed' and prior.lease_until <= now())
  order by case when due.kind = 'reminder' then 0 else 1 end, due.meeting_at, due.household_id, due.user_id
  limit 20
  on conflict (household_id, user_id, delivery_key) do update
    set state = 'claimed', attempts = delivery.attempts + 1, retry_after = null,
        meeting_at = excluded.meeting_at, lease_until = now() + interval '2 minutes'
    where (delivery.state = 'retry' and delivery.retry_after <= now() and delivery.send_attempts < 3)
       or (delivery.state = 'claimed' and delivery.lease_until <= now())
  returning delivery.id, delivery.attempts;
$$;

create function public.check_meeting_reminder(delivery_id uuid, claim_attempt integer)
returns table (household_id uuid, meeting_at timestamptz, review_week date, email text, kind text, revision integer)
language sql security definer
set search_path = ''
as $$
  update private.meeting_reminder_deliveries as delivery
  set state = 'sending', send_attempts = delivery.send_attempts + 1,
      lease_until = now() + interval '2 minutes'
  from private.due_meeting_reminders() due
  where delivery.id = delivery_id and delivery.state = 'claimed' and delivery.attempts = claim_attempt
    and delivery.lease_until > now()
    and (delivery.household_id, delivery.user_id, delivery.delivery_key) =
        (due.household_id, due.user_id, due.delivery_key)
  returning due.household_id, due.meeting_at, due.review_week, due.email, due.kind, due.revision;
$$;

create function public.finish_meeting_reminder(delivery_id uuid, claim_attempt integer, result text)
returns void
language sql security definer
set search_path = ''
as $$
  update private.meeting_reminder_deliveries
  set state = result, retry_after = case when result = 'retry' then now() + interval '2 minutes' end
  where id = delivery_id and attempts = claim_attempt and lease_until > now()
    and state in ('claimed', 'sending')
    and result in ('retry', 'sent', 'uncertain', 'skipped');
$$;

revoke all on function public.claim_meeting_reminders() from public, anon, authenticated;
revoke all on function public.check_meeting_reminder(uuid, integer) from public, anon, authenticated;
revoke all on function public.finish_meeting_reminder(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.claim_meeting_reminders() to service_role;
grant execute on function public.check_meeting_reminder(uuid, integer) to service_role;
grant execute on function public.finish_meeting_reminder(uuid, integer, text) to service_role;
