import type { CSSProperties } from "react";

export const input: CSSProperties = {
  padding: 10, borderRadius: 10, border: "1px solid var(--line)", background: "var(--panel)", color: "inherit", font: "inherit",
};
export const primary: CSSProperties = {
  padding: "10px 14px", borderRadius: 10, border: 0, background: "var(--acc)", color: "#062", fontWeight: 600,
};
export const ghost: CSSProperties = {
  display: "inline-flex", alignItems: "center", gap: 4, padding: "6px 10px", borderRadius: 8,
  border: "1px solid var(--line)", background: "var(--panel)", fontSize: 12,
};
