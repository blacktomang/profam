-- Local dummy database only. The test runs inside a rolled-back transaction.
begin;
do $$
declare
  owner_id uuid := gen_random_uuid();
  adult_id uuid := gen_random_uuid();
  outsider_id uuid := gen_random_uuid();
  target uuid;
  mailbox text := adult_id::text || '@example.test';
  receipt uuid := gen_random_uuid();
  original_deadline timestamptz;
  outcome record;
  token text := repeat('a',64);
  i integer;
begin
  insert into auth.users(id,email,email_confirmed_at) values
    (owner_id,owner_id::text||'@example.test',now()),(adult_id,mailbox,now()),
    (outsider_id,outsider_id::text||'@example.test',now());
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  target := public.create_household('Test family','Owner');
  select * into outcome from public.issue_invitation(target, mailbox, token, null, receipt);
  assert outcome.status='issued';
  original_deadline := outcome.deadline;
  select * into outcome from public.issue_invitation(target, mailbox, repeat('b',64), null, gen_random_uuid());
  assert outcome.status='cooldown' and outcome.deadline=original_deadline;
  perform set_config('request.jwt.claim.sub',outsider_id::text,true);
  assert public.accept_invitation(token,'Outside') is null;
  perform set_config('request.jwt.claim.sub',adult_id::text,true);
  assert public.accept_invitation(token,'Adult')=target;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  assert public.revoke_invitation(target,(select id from public.invitations where token_hash=token))='already_joined';
  assert (select status from public.issue_invitation(target,mailbox,repeat('c',64),null,gen_random_uuid()))='member';
  -- Seed the outstanding link that older releases allowed for an active adult.
  insert into public.invitations(household_id,email,token_hash) values(target,mailbox,repeat('d',64));
  assert public.manage_adult(target,adult_id,'remove');
  perform set_config('request.jwt.claim.sub',adult_id::text,true);
  assert public.accept_invitation(repeat('d',64),'Adult') is null;
  assert public.accept_invitation(token,'Adult') is null;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  update public.invitations set expires_at=clock_timestamp() where household_id=target and accepted_at is null;
  assert (select status from public.issue_invitation(target,mailbox,repeat('e',64),null,receipt))='issued';
  perform set_config('request.jwt.claim.sub',adult_id::text,true);
  assert public.accept_invitation(repeat('e',64),'Adult')=target;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  assert (select status from public.issue_invitation(target,'one@example.test,two@example.test',token,null,receipt))='invalid';
  select * into outcome from public.issue_invitation(target,'cancel@example.test',repeat('f',64),null,receipt);
  assert outcome.status='issued';
  original_deadline := outcome.deadline;
  assert public.revoke_invitation(target,(select id from public.invitations where token_hash=repeat('f',64)))='canceled';
  select * into outcome from public.issue_invitation(target,'cancel@example.test',token,null,gen_random_uuid());
  assert outcome.status='cooldown' and outcome.deadline=original_deadline;
  receipt:=gen_random_uuid();
  select * into outcome from public.issue_invitation(target,'failed@example.test',repeat('9',64),null,receipt);
  assert outcome.status='issued';
  assert public.fail_invitation_delivery(target,gen_random_uuid()) is null;
  original_deadline:=public.fail_invitation_delivery(target,receipt);
  assert original_deadline between clock_timestamp()+interval '4 minutes 59 seconds' and clock_timestamp()+interval '5 minutes';
  assert (select deadline from public.issue_invitation(target,'failed@example.test',token,null,gen_random_uuid()))=original_deadline;
  for i in 1..15 loop
    assert (select status from public.issue_invitation(target,i||'@example.test',lpad(to_hex(i),64,'0'),null,gen_random_uuid()))='issued';
  end loop;
  assert (select status from public.issue_invitation(target,'quota@example.test',token,null,gen_random_uuid()))='quota';
  update public.invitations set created_at=clock_timestamp()-interval '24 hours'
    where household_id=target and token_hash=repeat('a',64);
  assert (select status from public.issue_invitation(target,'quota@example.test',repeat('8',64),null,gen_random_uuid()))='issued';
  assert not has_function_privilege('authenticated','public.fail_invitation_delivery(uuid,uuid)','EXECUTE');
  assert has_function_privilege('service_role','public.fail_invitation_delivery(uuid,uuid)','EXECUTE');
  assert not has_column_privilege('authenticated','public.invitations','failure_key','SELECT');
  assert not has_function_privilege('authenticated','private.accept_invitation(text,text)','EXECUTE');
  assert not has_function_privilege('anon','public.issue_invitation(uuid,text,text,uuid,uuid)','EXECUTE');

end;
$$;
rollback;
