-- Atomic double-entry credit ledger. Requires the tables created by `pnpm db:migrate`.
-- Contains no Supabase-specific dependencies, so it also runs on plain PostgreSQL (used by CI tests).
-- Idempotent: safe to re-run.

-- ===== integrity triggers =====
create or replace function ledger_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'LEDGER_IMMUTABLE'; end if;
  if new.org_id <> old.org_id or new.group_id <> old.group_id or new.account <> old.account
     or new.debit <> old.debit or new.credit <> old.credit then
    raise exception 'LEDGER_IMMUTABLE';
  end if;
  if old.status <> 'pending' and new.status <> old.status then raise exception 'LEDGER_FINAL'; end if;
  return new;
end $$;

drop trigger if exists ledger_guard_trg on credit_ledger;
create trigger ledger_guard_trg before update or delete on credit_ledger
  for each row execute function ledger_guard();

create or replace function ledger_balanced() returns trigger language plpgsql as $$
declare d bigint; c bigint;
begin
  select coalesce(sum(debit), 0), coalesce(sum(credit), 0) into d, c from credit_ledger where group_id = new.group_id;
  if d <> c then raise exception 'LEDGER_UNBALANCED'; end if;
  return null;
end $$;

drop trigger if exists ledger_balanced_trg on credit_ledger;
create constraint trigger ledger_balanced_trg after insert on credit_ledger
  deferrable initially deferred for each row execute function ledger_balanced();

-- ===== balance =====
-- org_wallet is a liability account: balance = credits - debits over posted + pending rows (voided rows excluded).
create or replace function wallet_balance(p_org uuid) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(sum(credit - debit), 0)::int from credit_ledger
  where org_id = p_org and account = 'org_wallet' and status in ('posted', 'pending');
$$;

-- ===== expiry of pending holds older than 15 minutes =====
create or replace function void_expired_holds(p_org uuid default null) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with s as (
    update credit_ledger set status = 'voided'
    where status = 'pending'
      and created_at < now() - interval '15 minutes'
      and (p_org is null or org_id = p_org)
    returning group_id
  )
  select count(distinct group_id) into n from s;
  return coalesce(n, 0);
end $$;

-- ===== reserve: wallet -> reserve_hold (pending). Idempotent per key. =====
create or replace function reserve_credits(p_org uuid, p_amount int, p_key text) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid; st entry_status;
begin
  if p_amount <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text, 0));
  perform void_expired_holds(p_org);

  select group_id, status into g, st from credit_ledger
    where org_id = p_org and idempotency_key = p_key and account = 'org_wallet' limit 1;
  if found then
    if st = 'pending' then return g; end if;
    raise exception 'HOLD_CLOSED';
  end if;

  if wallet_balance(p_org) < p_amount then raise exception 'INSUFFICIENT_CREDITS'; end if;

  g := gen_random_uuid();
  insert into credit_ledger(org_id, group_id, idempotency_key, account, debit, credit, status, meta) values
    (p_org, g, p_key, 'org_wallet',   p_amount, 0,        'pending', '{"kind":"reserve"}'),
    (p_org, g, p_key, 'reserve_hold', 0,        p_amount, 'pending', '{"kind":"reserve"}');
  return g;
end $$;

-- ===== lookup of a live hold (moves 2-4 of a mission) =====
create or replace function get_hold(p_org uuid, p_key text) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  perform void_expired_holds(p_org);
  select group_id into g from credit_ledger
    where org_id = p_org and idempotency_key = p_key and account = 'org_wallet' and status = 'pending' limit 1;
  return g;
end $$;

-- ===== commit: pending -> posted, then move the hold into usage_expense =====
create or replace function commit_credits(p_group uuid, p_org uuid) returns void
language plpgsql security definer set search_path = public as $$
declare n int; amt int; g2 uuid := gen_random_uuid();
begin
  perform pg_advisory_xact_lock(hashtextextended(p_org::text, 0));
  update credit_ledger set status = 'posted' where group_id = p_group and org_id = p_org and status = 'pending';
  get diagnostics n = row_count;
  if n = 0 then raise exception 'HOLD_NOT_PENDING'; end if;
  select credit into amt from credit_ledger where group_id = p_group and account = 'reserve_hold';
  insert into credit_ledger(org_id, group_id, account, debit, credit, status, meta) values
    (p_org, g2, 'reserve_hold',  amt, 0,   'posted', jsonb_build_object('kind', 'settle', 'hold', p_group)),
    (p_org, g2, 'usage_expense', 0,   amt, 'posted', jsonb_build_object('kind', 'settle', 'hold', p_group));
end $$;

-- ===== void: failed calls never deduct credits =====
create or replace function void_credits(p_group uuid, p_org uuid) returns void
language sql security definer set search_path = public as $$
  update credit_ledger set status = 'voided' where group_id = p_group and org_id = p_org and status = 'pending';
$$;

-- ===== optional: pg_cron schedule (Supabase). The Kubernetes CronJob is the primary scheduler. =====
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    begin
      create extension if not exists pg_cron;
      perform cron.schedule('void-expired-holds', '*/5 * * * *', 'select public.void_expired_holds()');
    exception when others then null;
    end;
  end if;
end $$;

-- ===== privileges: server-side (service role) only =====
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    revoke all on function wallet_balance(uuid), void_expired_holds(uuid), reserve_credits(uuid, int, text),
      get_hold(uuid, text), commit_credits(uuid, uuid), void_credits(uuid, uuid)
      from public, anon, authenticated;
    grant execute on function wallet_balance(uuid), void_expired_holds(uuid), reserve_credits(uuid, int, text),
      get_hold(uuid, text), commit_credits(uuid, uuid), void_credits(uuid, uuid)
      to service_role;
  end if;
end $$;
