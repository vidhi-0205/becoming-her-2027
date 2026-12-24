import { PillarPlaceholder } from "@/components/layout/PillarPlaceholder";

export default function AnalyticsPage() {
  return (
    <PillarPlaceholder
      id="analytics"
      eyebrow="Workspace"
      title="Analytics"
      description="Reflect on your 2027 momentum across DSA, habits, wellness, and placements."
      plannedModules={[
        "Weekly habit consistency and streak charts via Recharts",
        "DSA problem-solving velocity and topic mastery breakdown",
        "Sleep, hydration, and mood trend insights",
      ]}
    />
  );
}
