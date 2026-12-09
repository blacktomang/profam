create type public.goal_status as enum ('planned', 'in_progress', 'done');

create table public.weekly_goals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  adult_id uuid,
  child_id uuid,
  week_start date not null check (
    week_start between date '0001-01-01' and date '9999-12-31'
    and extract(isodow from week_start) = 1
  ),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  next_step text check (char_length(next_step) between 1 and 250),
  status public.goal_status not null default 'planned',
  outcome text check (char_length(outcome) between 1 and 250),
  lesson text check (char_length(lesson) between 1 and 250),
  obstacle text check (char_length(obstacle) between 1 and 250),
  help_needed text check (char_length(help_needed) between 1 and 250),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(adult_id, child_id) = 1),
  foreign key (household_id, adult_id) references public.memberships(household_id, user_id),
  foreign key (household_id, child_id) references public.child_profiles(household_id, id),
  unique nulls not distinct (household_id, week_start, adult_id, child_id)
);

alter table public.weekly_goals enable row level security;
revoke all on public.weekly_goals from anon, authenticated;
grant select on public.weekly_goals to authenticated;
create policy "Active adults read household goals" on public.weekly_goals
for select to authenticated using (private.is_active_member(household_id));

create function private.require_goal_author(target uuid, adult uuid, child uuid)
returns void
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

  if child is null and adult = auth.uid() then return; end if;

  if adult is null and child is not null then
    perform 1 from public.child_profiles
    where household_id = target and id = child and assigned_to = auth.uid()
    for share;
    if found then return; end if;
  end if;

  raise exception 'Goal owner or assigned adult required' using errcode = '42501';
end;
$$;
revoke all on function private.require_goal_author(uuid, uuid, uuid) from public;

create function public.save_weekly_goal(
  target uuid, goal_week date, adult uuid, child uuid, goal_title text, step text,
  goal_state public.goal_status, what_happened text, what_learned text, what_blocked text, requested_help text
)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.require_goal_author(target, adult, child);
  insert into public.weekly_goals (
    household_id, week_start, adult_id, child_id, title, next_step, status, outcome, lesson, obstacle, help_needed
  ) values (
    target, goal_week, adult, child, btrim(goal_title), nullif(btrim(step), ''), goal_state,
    nullif(btrim(what_happened), ''), nullif(btrim(what_learned), ''),
    nullif(btrim(what_blocked), ''), nullif(btrim(requested_help), '')
  ) on conflict (household_id, week_start, adult_id, child_id)
  do update set title = excluded.title, next_step = excluded.next_step, status = excluded.status,
    outcome = excluded.outcome, lesson = excluded.lesson, obstacle = excluded.obstacle,
    help_needed = excluded.help_needed, updated_at = now();
  return found;
end;
$$;

create function public.carry_weekly_goal(target uuid, source_goal uuid, revised_step text)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  source public.weekly_goals;
begin
  if not private.is_active_member(target) then
    raise exception 'Active adult required' using errcode = '42501';
  end if;
  select * into source from public.weekly_goals
  where household_id = target and id = source_goal;
  if not found then return 'unavailable'; end if;

  perform private.require_goal_author(target, source.adult_id, source.child_id);

  select * into source from public.weekly_goals
  where household_id = target and id = source_goal and status <> 'done'
  for share;
  if not found then return 'unavailable'; end if;

  if char_length(btrim(revised_step)) not between 1 and 250 or revised_step is null then
    raise exception 'A next step is required' using errcode = '23514';
  end if;

  insert into public.weekly_goals (household_id, week_start, adult_id, child_id, title, next_step, status)
  values (target, source.week_start + 7, source.adult_id, source.child_id, source.title, btrim(revised_step), 'planned')
  on conflict (household_id, week_start, adult_id, child_id) do nothing;
  if found then return 'created'; end if;
  return 'already_set';
end;
$$;

revoke all on function public.save_weekly_goal(uuid, date, uuid, uuid, text, text, public.goal_status, text, text, text, text) from public;
revoke all on function public.carry_weekly_goal(uuid, uuid, text) from public;
grant execute on function public.save_weekly_goal(uuid, date, uuid, uuid, text, text, public.goal_status, text, text, text, text) to authenticated;
grant execute on function public.carry_weekly_goal(uuid, uuid, text) to authenticated;
