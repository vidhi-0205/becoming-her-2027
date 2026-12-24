import { PillarPlaceholder } from "@/components/layout/PillarPlaceholder";

export default function GoalsPage() {
  return (
    <PillarPlaceholder
      id="goals"
      eyebrow="2027 Chapter"
      title="Goals & Manifestation"
      description="Define your 2027 yearly goals, milestone steps, gratitude notes, and private vision board."
      plannedModules={[
        "Pillar-based 2027 goal tracker with child milestones",
        "Manifestation & gratitude journal with private photo uploads",
        "Pinterest-style private vision board powered by Supabase Storage",
      ]}
    />
  );
}
