-- Run against a migrated test database. The fixture rolls back.
begin;
insert into auth.users (id,email,email_confirmed_at) values
('350d3132-46ea-4a52-a710-efe7011aba13','calendar-lease-fixture@example.test',now());
insert into public.households (id,name,created_by,meeting_day,meeting_time,meeting_revision) values
('350d3132-46ea-4a52-a710-efe7011aba16','Calendar lease fixture','350d3132-46ea-4a52-a710-efe7011aba13',1,'19:00',1);
insert into public.memberships(household_id,user_id,role,display_name) values
('350d3132-46ea-4a52-a710-efe7011aba16','350d3132-46ea-4a52-a710-efe7011aba13','owner','Dummy owner');
do $$
declare
  target uuid := '350d3132-46ea-4a52-a710-efe7011aba16';
  delivery_id uuid;
begin
  perform * from public.claim_meeting_reminders();
  select id into strict delivery_id from private.meeting_reminder_deliveries
  where household_id=target and kind='calendar-request';
  update private.meeting_reminder_deliveries set lease_until=now()-interval '1 second' where id=delivery_id;
  if exists (select from public.check_meeting_reminder(delivery_id,1)) then
    raise exception 'Expired pre-send claim allowed to send';
  end if;
  if not exists (select from public.claim_meeting_reminders() where id=delivery_id and attempt=2) then
    raise exception 'Interrupted pre-send claim was not reclaimed';
  end if;
  if exists (select from public.check_meeting_reminder(delivery_id,1))
    or not exists (select from public.check_meeting_reminder(delivery_id,2)) then
    raise exception 'Lease fencing failed';
  end if;
  if exists (select from public.check_meeting_reminder(delivery_id,2)) then
    raise exception 'Duplicate SMTP transition allowed';
  end if;
  update private.meeting_reminder_deliveries set lease_until=now()-interval '1 second' where id=delivery_id;
  if exists (select from public.claim_meeting_reminders() where id=delivery_id) then
    raise exception 'Ambiguous send was incorrectly reclaimed';
  end if;
  if not exists (select from private.meeting_reminder_deliveries where id=delivery_id and state='uncertain') then
    raise exception 'Expired send was not recorded as uncertain';
  end if;
end $$;
select '1..1';
select 'ok 1 - pre-send claims recover and ambiguous sends are fenced';
rollback;
