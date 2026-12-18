# Aether Desk

Multi-tenant SaaS workdesk with a Chrome-inspired tabbed shell, a 4-move "chess engine" execution planner, a white-label streaming AI gateway, dual-currency billing (USD via Stripe, BDT via SSLCommerz incl. bKash channel) and an atomic double-entry credit ledger.

Stack: React 18 + Vite + TypeScript (strict), Zustand, Supabase (Auth + Postgres), Drizzle ORM, Vercel Edge Functions **or** a Node server (Docker / Kubernetes).

## Architecture

| Piece | Where | Notes |
|---|---|---|
| SPA | `src/` | lazy-loaded pages, PWA shell cache, Inter + Hind Siliguri |
| Edge gateway | `api/gateway.ts` | JWT verified with `supabase.auth.getUser`, membership check, rate limits, SSE, backpressure, upstream headers stripped |
| Billing | `api/checkout.ts`, `api/webhooks/billing.ts` | Stripe (USD), SSLCommerz (BDT) |
| Node server | `server/index.ts` | runs the same handlers + static files + `/healthz` (Docker/K8s) |
| Schema | `db/schema.ts` | RLS enabled on every table |
| Ledger SQL | `db/0001_ledger_fns.sql` | `reserve_credits`, `commit_credits`, `void_credits`, `void_expired_holds` |
| RLS / team SQL | `db/0002_rls_and_team.sql` | policies, invites, billing RPCs (Supabase only) |

## Database connection pooling (two ports, two jobs)

| Variable | Port | Mode | Used by |
|---|---|---|---|
| `DATABASE_URL` | **6543** | Supabase Transaction mode (PgBouncer) | all runtime queries - `db/index.ts` uses `postgres(url, { prepare: false, max: 10, idle_timeout: 20 })` |
| `DIRECT_URL` | **5432** | Session mode | `drizzle-kit migrate` (`drizzle.config.ts`), `pnpm db:functions`, the Kubernetes CronJob |

- Transaction-mode poolers hand a different server connection to each transaction, so named prepared statements break: `prepare: false` is mandatory.
- `max: 10` is per process. Budget `10 x replicas` against your pooler's client limit (HPA max 10 replicas = 100 connections).
- `idle_timeout: 20` returns idle sockets quickly so scaled-down pods do not hold pooler slots.
- Migrations, DDL and `psql` need session semantics, so they never go through port 6543.
- The Vercel Edge gateway does not open Postgres sockets. It talks to Supabase over HTTPS (PostgREST RPC), which pools server-side. `db/index.ts` is used by the Node server (`/healthz?db=1`) and scripts.

## Local development

Prerequisites: Node >= 20.6, pnpm 9 (`corepack enable`), a Supabase project, an OpenAI-compatible chat-completions endpoint.

1. `pnpm install` (commit the generated `pnpm-lock.yaml`; CI and Docker use `--frozen-lockfile`).
2. `cp .env.example .env` and fill it in. Use the pooler URL on 6543 for `DATABASE_URL` and the 5432 URL for `DIRECT_URL`.
3. Create tables: `pnpm db:generate && pnpm db:migrate`.
4. Create functions, triggers and policies: `pnpm db:functions` (runs `0001_ledger_fns.sql` then `0002_rls_and_team.sql`).
5. In Supabase > Authentication > URL configuration add `http://localhost:3000` (and `http://localhost:3000/**`) to Redirect URLs.
6. Start everything:
   - Unified frontend + Edge gateway: `pnpm dev:edge` (runs `vercel dev`), or
   - Node server: `pnpm build && pnpm build:server && pnpm start:local`, then open http://localhost:3000.
7. Quality gates: `pnpm typecheck`, `pnpm test`, `pnpm build`.

Ledger tests need a disposable PostgreSQL database: `TEST_DATABASE_URL=postgres://... pnpm test`. Without it they are skipped (CI provides one).

## Scripts

`dev`, `dev:edge`, `build`, `build:server`, `start`, `start:local`, `typecheck`, `test`, `db:generate`, `db:migrate`, `db:functions`, `db:setup`.

## Docker

```
docker build --build-arg VITE_SUPABASE_URL=... --build-arg VITE_SUPABASE_ANON_KEY=... -t aether-desk .
docker run --rm -p 3000:3000 --env-file .env aether-desk
```

## Kubernetes

```
kubectl create secret generic aether-desk-secrets --from-env-file=.env
kubectl apply -f k8s/
```

Set the image in `k8s/deployment.yaml` to your registry path first. `k8s/cronjob.yaml` runs `SELECT void_expired_holds();` every 5 minutes against `DIRECT_URL`. Reservations also expire lazily inside `reserve_credits`/`get_hold`, so credits are never stuck even if the CronJob is down.

## Credit ledger rules

- A mission reserves 5 credits on move 1 (`reserve_credits`, idempotent per mission, 15-minute expiry).
- Move 4 completing calls `commit_credits`; any failure, upstream error, or client disconnect calls `void_credits`, so failed calls never deduct credits.
- Every ledger group must balance (debits = credits), enforced by a deferred constraint trigger; rows are immutable except `pending -> posted/voided`.

## Billing

- Stripe: subscribe the webhook to `invoice.paid` and `customer.subscription.deleted`. Signatures are verified with HMAC-SHA256 and a 5-minute tolerance.
- SSLCommerz: payments are one-off per 30 days (not recurring). IPNs are re-validated against the validation API and the amount is checked against the server-side plan price.
- Webhook processing is idempotent through `billing_events (provider, event_id)`.

## Security notes

- `.env` is git-ignored; only `.env.example` is committed.
- Server-only SQL functions are revoked from `anon`/`authenticated` and granted to `service_role`.
- Upstream provider names/headers never reach the browser: responses use a fixed header whitelist and re-framed SSE.
# Ether
# Ether
