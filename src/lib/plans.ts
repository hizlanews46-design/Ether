export type Currency = "USD" | "BDT";
export type PlanId = "free" | "pro" | "business";

export interface Plan {
  id: PlanId;
  name: string;
  credits: number;
  price: Record<Currency, number>;
  perks: string[];
  featured?: boolean;
}

export const PLANS: Plan[] = [
  { id: "free", name: "Free Starter", credits: 50, price: { USD: 0, BDT: 0 }, perks: ["50 credits (one-time)", "1 seat", "Markdown export"] },
  { id: "pro", name: "Pro", credits: 1000, price: { USD: 29, BDT: 1490 }, perks: ["1,000 credits / month", "5 seats", "Vision + voice", "Print-PDF export"], featured: true },
  { id: "business", name: "Business", credits: 5000, price: { USD: 99, BDT: 4990 }, perks: ["5,000 credits / month", "Unlimited seats", "Versioned deliverables", "Priority queue"] },
];

export const fmt = (c: Currency, n: number): string =>
  c === "USD" ? `$${n}` : `৳${n.toLocaleString("en-US")}`;
