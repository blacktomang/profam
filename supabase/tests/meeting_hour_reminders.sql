-- Run against a migrated test database. The fixture rolls back.
begin;
insert into auth.users (id,email,email_confirmed_at) values
('450d3132-46ea-4a52-a710-efe7011aba13','reminder-owner@example.test',now()),
('450d3132-46ea-4a52-a710-efe7011aba14','reminder-adult@example.test',now()),
('450d3132-46ea-4a52-a710-efe7011aba15','reminder-removed@example.test',now());
insert into public.households (id,name,created_by,meeting_day,meeting_time,meeting_revision) values
(
  '450d3132-46ea-4a52-a710-efe7011aba16',
  'Reminder fixture',
  '450d3132-46ea-4a52-a710-efe7011aba13',
  extract(isodow from ((now() at time zone 'Asia/Jakarta') + interval '30 minutes'))::integer,
  date_trunc('minute', (now() at time zone 'Asia/Jakarta') + interval '30 minutes')::time,
  1
);
insert into public.memberships(household_id,user_id,role,display_name,removed_at) values
('450d3132-46ea-4a52-a710-efe7011aba16','450d3132-46ea-4a52-a710-efe7011aba13','owner','Dummy owner',null),
('450d3132-46ea-4a52-a710-efe7011aba16','450d3132-46ea-4a52-a710-efe7011aba14','adult','Dummy adult',null),
('450d3132-46ea-4a52-a710-efe7011aba16','450d3132-46ea-4a52-a710-efe7011aba15','adult','Removed adult',now());

do $$
declare
  reminder_count integer;
begin
  select count(*) into reminder_count
  from private.due_meeting_reminders()
  where household_id = '450d3132-46ea-4a52-a710-efe7011aba16' and kind = 'reminder';
  if reminder_count <> 2 then
    raise exception 'Expected reminders for the two active adults, got %', reminder_count;
  end if;

  insert into public.meeting_recaps (household_id, week_start, summary, income_total, expense_total, created_by)
  values (
    '450d3132-46ea-4a52-a710-efe7011aba16',
    date_trunc('week', (now() at time zone 'Asia/Jakarta'))::date - 7,
    'Saved recap',
    0,
    0,
    '450d3132-46ea-4a52-a710-efe7011aba13'
  );

  select count(*) into reminder_count
  from private.due_meeting_reminders()
  where household_id = '450d3132-46ea-4a52-a710-efe7011aba16' and kind = 'reminder';
  if reminder_count <> 0 then
    raise exception 'Saved recap should skip reminders';
  end if;
end $$;
select '1..1';
select 'ok 1 - hour reminders skip removed adults and saved recaps';
rollback;
