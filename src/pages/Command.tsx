import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { primary } from "@/lib/ui";

export default function Command() {
  const open = useWorkspaceStore((s) => s.open);
  return (
    <section style={{ padding: 16, maxWidth: 700, margin: "0 auto" }}>
      <h2>Command Center</h2>
      <p style={{ color: "var(--mut)" }}>Start a 4-move mission. Each one opens in its own tab with independent state.</p>
      <button style={primary} onClick={() => open()}>New mission</button>
    </section>
  );
}
