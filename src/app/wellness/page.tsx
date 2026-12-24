import { PillarPlaceholder } from "@/components/layout/PillarPlaceholder";

export default function WellnessPage() {
  return (
    <PillarPlaceholder
      id="wellness"
      eyebrow="Pillar 04 · Self-Care"
      title="Health & Skincare"
      description="Nurture your energy with AM/PM skincare rituals, hydration, sleep, and mindful movement."
      plannedModules={[
        "Morning & evening skincare routine checklist",
        "Daily hydration, sleep hours, and movement log",
        "Gentle mood & energy trend insights",
      ]}
    />
  );
}
