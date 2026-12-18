import { sql } from "drizzle-orm";
import {
  pgTable, uuid, text, timestamp, integer, pgEnum, jsonb, index, uniqueIndex, primaryKey, check,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("member_role", ["owner", "admin", "member"]);
export const planEnum = pgEnum("plan", ["free", "pro", "business"]);
export const currencyEnum = pgEnum("currency", ["USD", "BDT"]);
export const accountEnum = pgEnum("ledger_account", ["org_wallet", "reserve_hold", "usage_expense", "credit_grant"]);
export const entryStatus = pgEnum("entry_status", ["pending", "posted", "voided"]);

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  locale: text("locale").notNull().default("en"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}).enableRLS();

export const organizationMembers = pgTable("organization_members", {
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull(),
  role: roleEnum("role").notNull().default("member"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("om_pk").on(t.orgId, t.userId), index("om_user").on(t.userId)]).enableRLS();

export const organizationInvites = pgTable("organization_invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: roleEnum("role").notNull().default("member"),
  token: text("token").notNull().unique(),
  invitedBy: uuid("invited_by").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("oi_org").on(t.orgId)]).enableRLS();

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().unique().references(() => organizations.id, { onDelete: "cascade" }),
  plan: planEnum("plan").notNull().default("free"),
  currency: currencyEnum("currency").notNull().default("USD"),
  priceMinor: integer("price_minor").notNull().default(0),
  monthlyCredits: integer("monthly_credits").notNull().default(50),
  status: text("status").notNull().default("active"),
  provider: text("provider"),
  externalRef: text("external_ref"),
  renewsAt: timestamp("renews_at", { withTimezone: true }),
}).enableRLS();

export const billingEvents = pgTable("billing_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  provider: text("provider").notNull(),
  eventId: text("event_id").notNull(),
  orgId: uuid("org_id"),
  kind: text("kind").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("be_uniq").on(t.provider, t.eventId)]).enableRLS();

export const rateLimits = pgTable("rate_limits", {
  key: text("key").notNull(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  count: integer("count").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.key, t.windowStart] })]).enableRLS();

export const creditLedger = pgTable("credit_ledger", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id),
  groupId: uuid("group_id").notNull(),
  idempotencyKey: text("idempotency_key"),
  account: accountEnum("account").notNull(),
  debit: integer("debit").notNull().default(0),
  credit: integer("credit").notNull().default(0),
  status: entryStatus("status").notNull().default("pending"),
  meta: jsonb("meta").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("cl_org").on(t.orgId, t.createdAt),
  index("cl_group").on(t.groupId),
  index("cl_pending").on(t.status, t.createdAt),
  uniqueIndex("cl_idem").on(t.orgId, t.idempotencyKey, t.account),
  check("cl_amounts", sql`${t.debit} >= 0 AND ${t.credit} >= 0 AND (${t.debit} = 0 OR ${t.credit} = 0)`),
]).enableRLS();

export const deliverables = pgTable("deliverables", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").notNull(),
  seriesId: uuid("series_id").notNull(),
  version: integer("version").notNull().default(1),
  title: text("title").notNull(),
  locale: text("locale").notNull().default("en"),
  goal: text("goal").notNull(),
  moves: jsonb("moves").$type<string[]>().notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("d_org").on(t.orgId, t.createdAt), uniqueIndex("d_ver").on(t.seriesId, t.version)]).enableRLS();
