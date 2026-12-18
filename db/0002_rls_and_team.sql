-- Supabase-only: depends on auth.uid(), auth.jwt() and auth.users. Run after 0001_ledger_fns.sql. Idempotent.
create extension if not exists pg_trgm with schema extensions;

create index if not exists d_title_trgm on deliverables using gin (title extensions.gin_trgm_ops);
create index if not exists d_body_trgm  on deliverables using gin (body  extensions.gin_trgm_ops);

-- ===== RLS on every table =====
alter table organizations        enable row level security;
alter table organization_members enable row level security;
alter table organization_invites enable row level security;
alter table subscriptions        enable row level security;
alter table credit_ledger        enable row level security;
alter table deliverables         enable row level security;
alter table billing_events       enable row level security;
alter table rate_limits          enable row level security;

-- SECURITY DEFINER helper avoids self-referencing policy recursion on organization_members
create or replace function is_org_member(p_org uuid, p_roles member_role[] default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from organization_members m
    where m.org_id = p_org and m.user_id = auth.uid() and (p_roles is null or m.role = any (p_roles))
  );
$$;

drop policy if exists org_read     on organizations;
drop policy if exists members_read on organization_members;
drop policy if exists invites_read on organization_invites;
drop policy if exists sub_read     on subscriptions;
drop policy if exists ledger_read  on credit_ledger;
drop policy if exists deliv_read   on deliverables;
drop policy if exists deliv_insert on deliverables;

create policy org_read     on organizations         for select using (is_org_member(id));
create policy members_read on organization_members for select using (is_org_member(org_id));
create policy invites_read on organization_invites  for select using (is_org_member(org_id, array['owner','admin']::member_role[]));
create policy sub_read     on subscriptions         for select using (is_org_member(org_id));
create policy ledger_read  on credit_ledger         for select using (is_org_member(org_id));
create policy deliv_read   on deliverables          for select using (is_org_member(org_id));
create policy deliv_insert on deliverables          for insert with check (is_org_member(org_id) and created_by = auth.uid());
-- billing_events and rate_limits: RLS on, no policies => only the service role can touch them.

-- ===== rate limiting (fixed window, atomic upsert) =====
create or replace function rate_limit_hit(p_key text, p_limit int, p_window int) returns boolean
language plpgsql security definer set search_path = public as $$
declare ws timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window) * p_window); c int;
begin
  insert into rate_limits(key, window_start, count) values (p_key, ws, 1)
  on conflict (key, window_start) do update set count = rate_limits.count + 1
  returning count into c;
  if random() < 0.01 then delete from rate_limits where window_start < now() - interval '1 hour'; end if;
  return c <= p_limit;
end $$;

-- ===== onboarding =====
create or replace function create_org(p_name text, p_slug text, p_locale text) returns uuid
language plpgsql security definer set search_path = public as $$
declare o uuid := gen_random_uuid(); g uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
  insert into organizations(id, name, slug, locale) values (o, p_name, p_slug, p_locale);
  insert into organization_members(org_id, user_id, role) values (o, auth.uid(), 'owner');
  insert into subscriptions(org_id) values (o);
  insert into credit_ledger(org_id, group_id, account, debit, credit, status, meta) values
    (o, g, 'credit_grant', 50, 0,  'posted', '{"kind":"signup"}'),
    (o, g, 'org_wallet',   0,  50, 'posted', '{"kind":"signup"}');
  return o;
end $$;

create or replace function my_balance(p_org uuid) returns integer
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_org_member(p_org) then raise exception 'FORBIDDEN'; end if;
  return wallet_balance(p_org);
end $$;

-- ===== billing (service role only) =====
create or replace function apply_subscription(
  p_org uuid, p_plan plan, p_currency currency, p_provider text, p_event_id text,
  p_price_minor int, p_credits int, p_period_end timestamptz, p_ext_ref text
) returns boolean
language plpgsql security definer set search_path = public as $$
declare g uuid := gen_random_uuid();
begin
  insert into billing_events(provider, event_id, org_id, kind) values (p_provider, p_event_id, p_org, 'payment')
  on conflict do nothing;
  if not found then return false; end if;
  update subscriptions set plan = p_plan, currency = p_currency, price_minor = p_price_minor,
    monthly_credits = p_credits, status = 'active', provider = p_provider, external_ref = p_ext_ref,
    renews_at = p_period_end
  where org_id = p_org;
  if not found then raise exception 'ORG_NOT_FOUND'; end if;
  insert into credit_ledger(org_id, group_id, account, debit, credit, status, meta) values
    (p_org, g, 'credit_grant', p_credits, 0, 'posted', jsonb_build_object('kind', 'plan_grant', 'provider', p_provider, 'event', p_event_id)),
    (p_org, g, 'org_wallet',   0, p_credits, 'posted', jsonb_build_object('kind', 'plan_grant', 'provider', p_provider, 'event', p_event_id));
  return true;
end $$;

create or replace function cancel_subscription(p_org uuid, p_provider text, p_event_id text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  insert into billing_events(provider, event_id, org_id, kind) values (p_provider, p_event_id, p_org, 'cancel')
  on conflict do nothing;
  if not found then return false; end if;
  update subscriptions set plan = 'free', price_minor = 0, monthly_credits = 50, status = 'canceled', renews_at = null
  where org_id = p_org;
  return true;
end $$;

-- ===== team =====
create or replace function org_members(p_org uuid)
returns table(user_id uuid, email text, role member_role, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_org_member(p_org) then raise exception 'FORBIDDEN'; end if;
  return query
    select m.user_id, u.email::text, m.role, m.created_at
    from organization_members m join auth.users u on u.id = m.user_id
    where m.org_id = p_org order by m.created_at;
end $$;

create or replace function invite_member(p_org uuid, p_email text, p_role member_role) returns text
language plpgsql security definer set search_path = public as $$
declare v_caller member_role; v_plan plan; v_limit int; v_seats int; v_token text;
begin
  select m.role into v_caller from organization_members m where m.org_id = p_org and m.user_id = auth.uid();
  if v_caller is null or v_caller = 'member' then raise exception 'FORBIDDEN'; end if;
  if p_role = 'owner' then raise exception 'INVALID_ROLE'; end if;
  if p_role = 'admin' and v_caller <> 'owner' then raise exception 'FORBIDDEN'; end if;
  if p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'INVALID_EMAIL'; end if;

  select s.plan into v_plan from subscriptions s where s.org_id = p_org;
  v_limit := case v_plan when 'free' then 1 when 'pro' then 5 else 2147483647 end;

  if exists (select 1 from organization_members m join auth.users u on u.id = m.user_id
             where m.org_id = p_org and lower(u.email) = lower(p_email)) then
    raise exception 'ALREADY_MEMBER';
  end if;

  delete from organization_invites where org_id = p_org and lower(email) = lower(p_email) and accepted_at is null;
  select (select count(*) from organization_members where org_id = p_org)
       + (select count(*) from organization_invites where org_id = p_org and accepted_at is null and expires_at > now())
    into v_seats;
  if v_seats >= v_limit then raise exception 'SEAT_LIMIT'; end if;

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into organization_invites(org_id, email, role, token, invited_by, expires_at)
    values (p_org, lower(p_email), p_role, v_token, auth.uid(), now() + interval '7 days');
  return v_token;
end $$;

create or replace function accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_inv organization_invites%rowtype; v_email text;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into v_inv from organization_invites
    where token = p_token and accepted_at is null and expires_at > now() for update;
  if not found then raise exception 'INVITE_INVALID'; end if;
  v_email := lower(coalesce(auth.jwt() ->> 'email', ''));
  if v_email <> lower(v_inv.email) then raise exception 'INVITE_EMAIL_MISMATCH'; end if;
  insert into organization_members(org_id, user_id, role) values (v_inv.org_id, auth.uid(), v_inv.role)
    on conflict do nothing;
  update organization_invites set accepted_at = now() where id = v_inv.id;
  return v_inv.org_id;
end $$;

create or replace function revoke_invite(p_invite uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  select org_id into v_org from organization_invites where id = p_invite;
  if v_org is null or not is_org_member(v_org, array['owner','admin']::member_role[]) then raise exception 'FORBIDDEN'; end if;
  delete from organization_invites where id = p_invite and accepted_at is null;
end $$;

create or replace function set_member_role(p_org uuid, p_user uuid, p_role member_role) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_org_member(p_org, array['owner']::member_role[]) then raise exception 'FORBIDDEN'; end if;
  if p_role = 'owner' then raise exception 'INVALID_ROLE'; end if;
  update organization_members set role = p_role where org_id = p_org and user_id = p_user and role <> 'owner';
end $$;

create or replace function remove_member(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_target member_role;
begin
  select m.role into v_target from organization_members m where m.org_id = p_org and m.user_id = p_user;
  if v_target is null or v_target = 'owner' then raise exception 'INVALID_TARGET'; end if;
  if p_user <> auth.uid() and not is_org_member(p_org, array['owner','admin']::member_role[]) then raise exception 'FORBIDDEN'; end if;
  if v_target = 'admin' and p_user <> auth.uid() and not is_org_member(p_org, array['owner']::member_role[]) then raise exception 'FORBIDDEN'; end if;
  delete from organization_members where org_id = p_org and user_id = p_user;
end $$;

-- ===== privileges =====
revoke all on function rate_limit_hit(text, int, int),
  apply_subscription(uuid, plan, currency, text, text, int, int, timestamptz, text),
  cancel_subscription(uuid, text, text)
  from public, anon, authenticated;
grant execute on function rate_limit_hit(text, int, int),
  apply_subscription(uuid, plan, currency, text, text, int, int, timestamptz, text),
  cancel_subscription(uuid, text, text)
  to service_role;

revoke all on function create_org(text, text, text), my_balance(uuid), org_members(uuid),
  invite_member(uuid, text, member_role), accept_invite(text), revoke_invite(uuid),
  set_member_role(uuid, uuid, member_role), remove_member(uuid, uuid)
  from public, anon;
grant execute on function create_org(text, text, text), my_balance(uuid), org_members(uuid),
  invite_member(uuid, text, member_role), accept_invite(text), revoke_invite(uuid),
  set_member_role(uuid, uuid, member_role), remove_member(uuid, uuid)
  to authenticated;
