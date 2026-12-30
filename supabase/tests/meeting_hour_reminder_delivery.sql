-- Run against a migrated test database. The fixture rolls back.
begin;
insert into auth.users (id, email, email_confirmed_at) values
  ('650d3132-46ea-4a52-a710-efe7011aba13', 'hour-owner@example.test', now()),
  ('650d3132-46ea-4a52-a710-efe7011aba14', 'hour-adult@example.test', now()),
  ('650d3132-46ea-4a52-a710-efe7011aba15', 'hour-removed@example.test', now()),
  ('650d3132-46ea-4a52-a710-efe7011aba17', 'hour-later@example.test', now()),
  ('650d3132-46ea-4a52-a710-efe7011aba18', 'hour-untimed@example.test', now()),
  ('650d3132-46ea-4a52-a710-efe7011aba19', 'hour-midnight@example.test', now());

insert into public.households (id, name, created_by, meeting_day, meeting_time, meeting_revision) values
(
  '650d3132-46ea-4a52-a710-efe7011aba16',
  'Hour reminder fixture',
  '650d3132-46ea-4a52-a710-efe7011aba13',
  extract(isodow from ((now() at time zone 'Asia/Jakarta') + interval '30 minutes'))::integer,
  date_trunc('minute', (now() at time zone 'Asia/Jakarta') + interval '30 minutes')::time,
  1
),
(
  '650d3132-46ea-4a52-a710-efe7011aba26',
  'Later meeting fixture',
  '650d3132-46ea-4a52-a710-efe7011aba17',
  extract(isodow from ((now() at time zone 'Asia/Jakarta') + interval '2 hours'))::integer,
  date_trunc('minute', (now() at time zone 'Asia/Jakarta') + interval '2 hours')::time,
  1
),
(
  '650d3132-46ea-4a52-a710-efe7011aba27',
  'Untimed meeting fixture',
  '650d3132-46ea-4a52-a710-efe7011aba18',
  extract(isodow from (now() at time zone 'Asia/Jakarta'))::integer,
  null,
  1
),
(
  '650d3132-46ea-4a52-a710-efe7011aba28',
  'Midnight meeting fixture',
  '650d3132-46ea-4a52-a710-efe7011aba19',
  3,
  '00:15',
  1
);

insert into public.memberships (household_id, user_id, role, display_name, removed_at) values
  ('650d3132-46ea-4a52-a710-efe7011aba16', '650d3132-46ea-4a52-a710-efe7011aba13', 'owner', 'Dummy owner', null),
  ('650d3132-46ea-4a52-a710-efe7011aba16', '650d3132-46ea-4a52-a710-efe7011aba14', 'adult', 'Dummy adult', null),
  ('650d3132-46ea-4a52-a710-efe7011aba16', '650d3132-46ea-4a52-a710-efe7011aba15', 'adult', 'Removed adult', now()),
  ('650d3132-46ea-4a52-a710-efe7011aba26', '650d3132-46ea-4a52-a710-efe7011aba17', 'owner', 'Later owner', null),
  ('650d3132-46ea-4a52-a710-efe7011aba27', '650d3132-46ea-4a52-a710-efe7011aba18', 'owner', 'Untimed owner', null),
  ('650d3132-46ea-4a52-a710-efe7011aba28', '650d3132-46ea-4a52-a710-efe7011aba19', 'owner', 'Midnight owner', null);

create function pg_temp.due_meeting_reminders_at(as_of timestamptz)
returns table (
  household_id uuid, user_id uuid, meeting_at timestamptz, review_week date,
  email text, kind text, delivery_key text, revision integer
)
language sql stable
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
      select ((as_of at time zone 'Asia/Jakarta')::date + offsets.days + schedule.meeting_time) as local_start
      from generate_series(0, 7) as offsets(days)
      where extract(isodow from (as_of at time zone 'Asia/Jakarta')::date + offsets.days) = schedule.meeting_day
        and (as_of at time zone 'Asia/Jakarta')::date + offsets.days + schedule.meeting_time > as_of at time zone 'Asia/Jakarta'
      order by offsets.days
      limit 1
    ) next
  )
  select occurrence.id, occurrence.user_id, occurrence.instant,
    date_trunc('week', occurrence.local_start)::date - 7, occurrence.email,
    'calendar-request', 'calendar:' || occurrence.meeting_revision::text, occurrence.meeting_revision
  from occurrences occurrence
  union all
  select occurrence.id, occurrence.user_id, occurrence.instant,
    date_trunc('week', occurrence.local_start)::date - 7, occurrence.email,
    'reminder',
    'reminder:' || occurrence.meeting_revision::text || ':' || occurrence.instant::text,
    occurrence.meeting_revision
  from occurrences occurrence
  where occurrence.meeting_time is not null
    and occurrence.instant > as_of
    and occurrence.instant <= as_of + interval '1 hour'
    and not exists (
      select 1
      from public.meeting_recaps recap
      where recap.household_id = occurrence.id
        and recap.week_start = date_trunc('week', occurrence.local_start)::date - 7
    );
$$;

do $$
declare
  reminder_count integer;
  later_count integer;
  untimed_count integer;
  midnight_count integer;
  live_count integer;
  replica_count integer;
  delivery_id uuid;
  claim_attempt integer;
  retry_count integer;
  reschedule_count integer;
  target uuid := '650d3132-46ea-4a52-a710-efe7011aba16';
  midnight_as_of timestamptz := timestamptz '2026-12-29 23:30:00+07';
begin
  select count(*) into live_count
  from private.due_meeting_reminders()
  where kind = 'reminder';
  select count(*) into replica_count
  from pg_temp.due_meeting_reminders_at(now())
  where kind = 'reminder';
  if live_count <> replica_count then
    raise exception 'Clock-shifted reminder query diverged from the live function';
  end if;

  select count(*) into reminder_count
  from private.due_meeting_reminders()
  where household_id = target and kind = 'reminder';
  if reminder_count <> 2 then
    raise exception 'Expected reminders for the two active adults, got %', reminder_count;
  end if;

  select count(*) into later_count
  from private.due_meeting_reminders()
  where household_id = '650d3132-46ea-4a52-a710-efe7011aba26' and kind = 'reminder';
  if later_count <> 0 then
    raise exception 'Meetings outside the one-hour window should skip reminders';
  end if;

  select count(*) into untimed_count
  from private.due_meeting_reminders()
  where household_id = '650d3132-46ea-4a52-a710-efe7011aba27' and kind = 'reminder';
  if untimed_count <> 0 then
    raise exception 'Untimed schedules should skip hour reminders';
  end if;

  select count(*) into midnight_count
  from pg_temp.due_meeting_reminders_at(midnight_as_of)
  where household_id = '650d3132-46ea-4a52-a710-efe7011aba28' and kind = 'reminder';
  if midnight_count <> 1 then
    raise exception 'Expected a midnight-crossing reminder, got %', midnight_count;
  end if;

  select count(*) into midnight_count
  from pg_temp.due_meeting_reminders_at(midnight_as_of - interval '90 minutes')
  where household_id = '650d3132-46ea-4a52-a710-efe7011aba28' and kind = 'reminder';
  if midnight_count <> 0 then
    raise exception 'A meeting more than one hour after the prior evening should skip reminders';
  end if;

  perform * from public.claim_meeting_reminders();
  select id, attempts into strict delivery_id, claim_attempt
  from private.meeting_reminder_deliveries
  where household_id = target
    and user_id = '650d3132-46ea-4a52-a710-efe7011aba13'
    and kind = 'reminder';
  if not exists (select from public.check_meeting_reminder(delivery_id, claim_attempt)) then
    raise exception 'Claimed hour reminder was not ready to send';
  end if;
  perform public.finish_meeting_reminder(delivery_id, claim_attempt, 'retry');
  if exists (select from public.claim_meeting_reminders() where id = delivery_id) then
    raise exception 'Retry became claimable before retry_after';
  end if;
  update private.meeting_reminder_deliveries
  set retry_after = now() - interval '1 second'
  where id = delivery_id;
  if not exists (
    select from public.claim_meeting_reminders()
    where id = delivery_id and attempt = claim_attempt + 1
  ) then
    raise exception 'Hour reminder retry was not reclaimed';
  end if;
  perform public.finish_meeting_reminder(delivery_id, claim_attempt + 1, 'sent');
  select id, attempts into strict delivery_id, claim_attempt
  from private.meeting_reminder_deliveries
  where household_id = target
    and user_id = '650d3132-46ea-4a52-a710-efe7011aba14'
    and kind = 'reminder';
  if not exists (select from public.check_meeting_reminder(delivery_id, claim_attempt)) then
    raise exception 'The second adult reminder was not ready to send';
  end if;
  perform public.finish_meeting_reminder(delivery_id, claim_attempt, 'sent');
  select count(*) into retry_count
  from private.meeting_reminder_deliveries
  where household_id = target and kind = 'reminder' and state = 'sent';
  if retry_count <> 2 then
    raise exception 'Expected both active adult reminders to be sent, got %', retry_count;
  end if;
  if exists (
    select from public.claim_meeting_reminders() claimed
    join private.meeting_reminder_deliveries delivery on delivery.id = claimed.id
    where delivery.household_id = target and delivery.kind = 'reminder'
  ) then
    raise exception 'Sent hour reminders were claimed again';
  end if;

  update public.households
  set meeting_revision = 2,
      meeting_time = date_trunc('minute', (now() at time zone 'Asia/Jakarta') + interval '20 minutes')::time,
      meeting_day = extract(isodow from ((now() at time zone 'Asia/Jakarta') + interval '20 minutes'))::integer
  where id = target;
  select count(*) into reschedule_count
  from private.due_meeting_reminders()
  where household_id = target and kind = 'reminder';
  if reschedule_count <> 2 then
    raise exception 'Rescheduled meeting should create new hour reminders, got %', reschedule_count;
  end if;

  insert into public.meeting_recaps (household_id, week_start, summary, income_total, expense_total, created_by)
  values (
    target,
    date_trunc('week', ((now() at time zone 'Asia/Jakarta') + interval '20 minutes'))::date - 7,
    'Saved recap',
    0,
    0,
    '650d3132-46ea-4a52-a710-efe7011aba13'
  );
  select count(*) into reminder_count
  from private.due_meeting_reminders()
  where household_id = target and kind = 'reminder';
  if reminder_count <> 0 then
    raise exception 'Saved recap should skip reminders after a reschedule';
  end if;
end $$;
select '1..1';
select 'ok 1 - hour reminders cover window, retry, reschedule, and midnight';
rollback;
