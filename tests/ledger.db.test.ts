import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { readFileSync } from "node:fs";
import postgres from "postgres";

const url = process.env.TEST_DATABASE_URL;
const ORG = "11111111-1111-4111-8111-111111111111";

// Requires a DISPOSABLE PostgreSQL database. CI provides one; locally set TEST_DATABASE_URL.
describe.skipIf(!url)("atomic credit ledger (real PostgreSQL)", () => {
  const sql = postgres(url ?? "postgres://localhost:5432/unused", { max: 1, onnotice: () => undefined });

  const balance = async (): Promise<number> => {
    const r = await sql`select wallet_balance(${ORG}::uuid) as b`;
    return Number(r[0]?.b);
  };
  const grant = async (n: number): Promise<void> => {
    const gid = crypto.randomUUID();
    await sql`
      insert into credit_ledger(org_id, group_id, account, debit, credit, status) values
      (${ORG}::uuid, ${gid}::uuid, 'credit_grant', ${n}::int, 0, 'posted'),
      (${ORG}::uuid, ${gid}::uuid, 'org_wallet', 0, ${n}::int, 'posted')`;
  };

  beforeAll(async () => {
    await sql.unsafe(`
      drop table if exists credit_ledger, organizations cascade;
      drop type if exists ledger_account, entry_status cascade;
      create type ledger_account as enum ('org_wallet','reserve_hold','usage_expense','credit_grant');
      create type entry_status as enum ('pending','posted','voided');
      create table organizations (id uuid primary key);
      create table credit_ledger (
        id uuid primary key default gen_random_uuid(),
        org_id uuid not null references organizations(id),
        group_id uuid not null,
        idempotency_key text,
        account ledger_account not null,
        debit integer not null default 0,
        credit integer not null default 0,
        status entry_status not null default 'pending',
        meta jsonb default '{}',
        created_at timestamptz not null default now(),
        check (debit >= 0 and credit >= 0 and (debit = 0 or credit = 0))
      );
      create unique index cl_idem on credit_ledger(org_id, idempotency_key, account);
      insert into organizations values ('${ORG}');
    `);
    await sql.unsafe(readFileSync("db/0001_ledger_fns.sql", "utf8"));
    await grant(50);
  });
  afterAll(async () => { await sql.end(); });

  it("reserve deducts, is idempotent, and void restores", async () => {
    const g = (await sql`select reserve_credits(${ORG}::uuid, 5, 'k1') as g`)[0]?.g as string;
    expect(await balance()).toBe(45);
    const again = (await sql`select reserve_credits(${ORG}::uuid, 5, 'k1') as g`)[0]?.g as string;
    expect(again).toBe(g);
    expect(await balance()).toBe(45);
    await sql`select void_credits(${g}::uuid, ${ORG}::uuid)`;
    expect(await balance()).toBe(50);
  });

  it("commit settles permanently and keeps every group balanced", async () => {
    const g = (await sql`select reserve_credits(${ORG}::uuid, 5, 'k2') as g`)[0]?.g as string;
    await sql`select commit_credits(${g}::uuid, ${ORG}::uuid)`;
    expect(await balance()).toBe(45);
    const bad = await sql`select group_id from credit_ledger group by group_id having sum(debit) <> sum(credit)`;
    expect(bad.length).toBe(0);
    await expect(sql`select commit_credits(${g}::uuid, ${ORG}::uuid)`).rejects.toThrow(/HOLD_NOT_PENDING/);
  });

  it("rejects reservations above the balance", async () => {
    await expect(sql`select reserve_credits(${ORG}::uuid, 1000, 'k3')`).rejects.toThrow(/INSUFFICIENT_CREDITS/);
  });

  it("void_expired_holds voids pending holds older than 15 minutes", async () => {
    const before = await balance();
    const g = (await sql`select reserve_credits(${ORG}::uuid, 5, 'k4') as g`)[0]?.g as string;
    expect(await balance()).toBe(before - 5);
    await sql`update credit_ledger set created_at = now() - interval '16 minutes' where group_id = ${g}::uuid`;
    const n = (await sql`select void_expired_holds() as n`)[0]?.n as number;
    expect(Number(n)).toBeGreaterThanOrEqual(1);
    expect(await balance()).toBe(before);
    await expect(sql`select reserve_credits(${ORG}::uuid, 5, 'k4')`).rejects.toThrow(/HOLD_CLOSED/);
  });

  it("ledger rows are immutable", async () => {
    await expect(sql`update credit_ledger set debit = debit + 1`).rejects.toThrow(/LEDGER_IMMUTABLE/);
    await expect(sql`delete from credit_ledger`).rejects.toThrow(/LEDGER_IMMUTABLE/);
  });

  it("rejects unbalanced inserts", async () => {
    await expect(sql`
      insert into credit_ledger(org_id, group_id, account, debit, credit, status)
      values (${ORG}::uuid, gen_random_uuid(), 'org_wallet', 0, 9, 'posted')`).rejects.toThrow(/LEDGER_UNBALANCED/);
  });
});
