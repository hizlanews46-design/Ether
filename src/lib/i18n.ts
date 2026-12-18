import { create } from "zustand";

export type Lang = "en" | "bn";

const dict = {
  en: { cmd: "Command Center", plan: "Chess Planner", del: "Client Deliverables", bill: "Billing & Team", run: "Run mission", goal: "Describe your goal…", search: "Search or run a command", plans: "Plans" },
  bn: { cmd: "কমান্ড সেন্টার", plan: "চেস প্ল্যানার", del: "ক্লায়েন্ট ডেলিভারেবল", bill: "বিলিং ও টিম", run: "মিশন চালান", goal: "আপনার লক্ষ্য লিখুন…", search: "খুঁজুন বা কমান্ড দিন", plans: "প্ল্যান" },
} as const;

export type Key = keyof typeof dict.en;

const initial: Lang = localStorage.getItem("lang") === "bn" ? "bn" : "en";
document.documentElement.lang = initial;

export const useLang = create<{ lang: Lang; set: (l: Lang) => void }>((set) => ({
  lang: initial,
  set: (lang) => {
    localStorage.setItem("lang", lang);
    document.documentElement.lang = lang;
    set({ lang });
  },
}));

export const useT = (): ((k: Key) => string) => {
  const l = useLang((s) => s.lang);
  return (k) => dict[l][k];
};
