create type public.ledger_kind as enum ('income', 'expense');

create table public.shared_transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  created_by uuid not null,
  request_id uuid not null,
  entry_date date not null check (entry_date between date '0001-01-01' and date '9999-12-31'),
  kind public.ledger_kind not null,
  amount bigint not null check (amount between 1 and 9007199254740991),
  label text not null check (char_length(btrim(label)) between 1 and 100),
  category text check (char_length(btrim(category)) between 1 and 60),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (household_id, created_by) references public.memberships(household_id, user_id),
  unique (household_id, created_by, request_id)
);

create index shared_transactions_week
on public.shared_transactions (household_id, entry_date, created_at)
where deleted_at is null;

alter table public.shared_transactions enable row level security;
revoke all on public.shared_transactions from anon, authenticated;
grant select on public.shared_transactions to authenticated;
create policy "Active adults read household transactions" on public.shared_transactions
for select to authenticated using (
  deleted_at is null and private.is_active_member(household_id)
);

create function public.add_transaction(
  target uuid, submission uuid, happened_on date, direction public.ledger_kind,
  rupiah bigint, summary text, entry_category text
)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  existing public.shared_transactions;
begin
  perform 1 from public.memberships
  where household_id = target and user_id = caller and removed_at is null
  for share;
  if not found then
    raise exception 'Active adult required' using errcode = '42501';
  end if;

  insert into public.shared_transactions
    (household_id, created_by, request_id, entry_date, kind, amount, label, category)
  values (target, caller, submission, happened_on, direction, rupiah,
    btrim(summary), nullif(btrim(entry_category), ''))
  on conflict (household_id, created_by, request_id) do nothing;
  if found then return 'created'; end if;

  select * into existing from public.shared_transactions
  where household_id = target and created_by = caller and request_id = submission;
  if existing.deleted_at is not null then return 'deleted'; end if;
  if (existing.entry_date, existing.kind, existing.amount, existing.label, existing.category)
    is distinct from (happened_on, direction, rupiah, btrim(summary), nullif(btrim(entry_category), '')) then
    return 'conflict';
  end if;
  return 'repeated';
end;
$$;

create function public.correct_transaction(
  target uuid, entry uuid, happened_on date, direction public.ledger_kind,
  rupiah bigint, summary text, entry_category text
)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
begin
  perform 1 from public.memberships
  where household_id = target and user_id = caller and removed_at is null
  for share;
  if not found then
    raise exception 'Active adult required' using errcode = '42501';
  end if;

  update public.shared_transactions
  set entry_date = happened_on, kind = direction, amount = rupiah,
      label = btrim(summary), category = nullif(btrim(entry_category), '')
  where household_id = target and id = entry and created_by = caller and deleted_at is null;
  return found;
end;
$$;

create function public.delete_transaction(target uuid, entry uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
begin
  perform 1 from public.memberships
  where household_id = target and user_id = caller and removed_at is null
  for share;
  if not found then
    raise exception 'Active adult required' using errcode = '42501';
  end if;

  update public.shared_transactions set deleted_at = coalesce(deleted_at, now())
  where household_id = target and id = entry and created_by = caller;
  return found;
end;
$$;

revoke all on function public.add_transaction(uuid, uuid, date, public.ledger_kind, bigint, text, text) from public;
revoke all on function public.correct_transaction(uuid, uuid, date, public.ledger_kind, bigint, text, text) from public;
revoke all on function public.delete_transaction(uuid, uuid) from public;
grant execute on function public.add_transaction(uuid, uuid, date, public.ledger_kind, bigint, text, text) to authenticated;
grant execute on function public.correct_transaction(uuid, uuid, date, public.ledger_kind, bigint, text, text) to authenticated;
grant execute on function public.delete_transaction(uuid, uuid) to authenticated;

create function public.read_ledger_week(target uuid, week_start date, week_end date)
returns jsonb
language sql stable security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'created_by', created_by, 'entry_date', entry_date,
    'kind', kind, 'amount', amount::text, 'label', label, 'category', category
  ) order by entry_date desc, created_at desc, id), '[]'::jsonb)
  from public.shared_transactions
  where household_id = target and entry_date between week_start and week_end;
$$;
revoke all on function public.read_ledger_week(uuid, date, date) from public;
grant execute on function public.read_ledger_week(uuid, date, date) to authenticated;
