import { PillarPlaceholder } from "@/components/layout/PillarPlaceholder";

export default function DsaPage() {
  return (
    <PillarPlaceholder
      id="dsa"
      eyebrow="Pillar 02 · Engineering"
      title="DSA & LeetCode"
      description="Log solved problems, master core patterns, and visualize your consistency over time."
      plannedModules={[
        "Problem log with difficulty, topic tags, and revision status",
        "Pattern mastery tracker (Arrays, Graphs, DP, Trees, etc.)",
        "Weekly problem-solving charts via Recharts",
      ]}
    />
  );
}
