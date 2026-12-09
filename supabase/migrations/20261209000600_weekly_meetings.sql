create table public.meeting_recaps (
  household_id uuid not null references public.households(id),
  week_start date not null check (
    week_start between date '0001-01-01' and date '9999-12-31'
    and extract(isodow from week_start) = 1
  ),
  summary text not null check (char_length(btrim(summary)) between 1 and 800),
  income_total numeric not null check (income_total >= 0 and scale(income_total) = 0),
  expense_total numeric not null check (expense_total >= 0 and scale(expense_total) = 0),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  primary key (household_id, week_start),
  foreign key (household_id, created_by) references public.memberships(household_id, user_id)
);

create table public.meeting_actions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  week_start date not null,
  position smallint not null check (position between 1 and 3),
  description text not null check (char_length(btrim(description)) between 1 and 180),
  assigned_to uuid not null,
  completed_at timestamptz,
  unique (household_id, week_start, position),
  foreign key (household_id, week_start) references public.meeting_recaps(household_id, week_start),
  foreign key (household_id, assigned_to) references public.memberships(household_id, user_id)
);

create index meeting_actions_open
on public.meeting_actions (household_id, week_start)
where completed_at is null;

alter table public.meeting_recaps enable row level security;
alter table public.meeting_actions enable row level security;
revoke all on public.meeting_recaps, public.meeting_actions from anon, authenticated;
grant select on public.meeting_recaps, public.meeting_actions to authenticated;

create policy "Active adults read household recaps" on public.meeting_recaps
for select to authenticated using (private.is_active_member(household_id));
create policy "Active adults read household actions" on public.meeting_actions
for select to authenticated using (private.is_active_member(household_id));

create function public.save_meeting(
  target uuid, meeting_week date, recap_summary text,
  discussed_income numeric, discussed_expenses numeric, initial_actions jsonb
)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  income numeric;
  expenses numeric;
  member uuid;
begin
  perform 1 from public.memberships
  where household_id = target and user_id = caller and removed_at is null
  for share;
  if not found then
    raise exception 'Active adult required' using errcode = '42501';
  end if;

  if meeting_week is null or meeting_week > date_trunc('week', now() at time zone 'Asia/Jakarta')::date
    or extract(isodow from meeting_week) <> 1 then
    raise exception 'Select a current or previous week' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(target::text || '/' || meeting_week::text, 0));
  if exists (select 1 from public.meeting_recaps
    where household_id = target and week_start = meeting_week) then
    return 'already_saved';
  end if;

  if initial_actions is null or jsonb_typeof(initial_actions) <> 'array' then
    raise exception 'Invalid meeting actions' using errcode = '23514';
  end if;
  if jsonb_array_length(initial_actions) > 3 then
    raise exception 'A recap supports up to three actions' using errcode = '23514';
  end if;

  for member in select distinct (action->>'adult')::uuid from jsonb_array_elements(initial_actions) a(action) order by 1
  loop
    perform 1 from public.memberships
    where household_id = target and user_id = member and removed_at is null
    for share;
    if not found then
      return 'inactive_assignee';
    end if;
  end loop;

  select coalesce(sum(amount) filter (where kind = 'income'), 0),
         coalesce(sum(amount) filter (where kind = 'expense'), 0)
  into income, expenses
  from public.shared_transactions
  where household_id = target and entry_date between meeting_week and meeting_week + 6 and deleted_at is null;
  if (income, expenses) is distinct from (discussed_income, discussed_expenses) then
    return 'ledger_changed';
  end if;

  insert into public.meeting_recaps (household_id, week_start, summary, income_total, expense_total, created_by)
  values (target, meeting_week, btrim(recap_summary), income, expenses, caller);

  insert into public.meeting_actions (household_id, week_start, position, description, assigned_to)
  select target, meeting_week, slot, btrim(action->>'description'), (action->>'adult')::uuid
  from jsonb_array_elements(initial_actions) with ordinality as a(action, slot);

  return 'saved';
end;
$$;

create function public.complete_meeting_action(target uuid, action_id uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  perform 1 from public.memberships
  where household_id = target and user_id = auth.uid() and removed_at is null
  for share;
  if not found then
    raise exception 'Active adult required' using errcode = '42501';
  end if;
  update public.meeting_actions
  set completed_at = coalesce(completed_at, now())
  where household_id = target and id = action_id;
  return found;
end;
$$;

revoke all on function public.save_meeting(uuid, date, text, numeric, numeric, jsonb) from public;
revoke all on function public.complete_meeting_action(uuid, uuid) from public;
grant execute on function public.save_meeting(uuid, date, text, numeric, numeric, jsonb) to authenticated;
grant execute on function public.complete_meeting_action(uuid, uuid) to authenticated;
