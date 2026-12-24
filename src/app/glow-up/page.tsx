import { PillarPlaceholder } from "@/components/layout/PillarPlaceholder";

export default function GlowUpPage() {
  return (
    <PillarPlaceholder
      id="glow-up"
      eyebrow="Wellness & Rituals"
      title="Glow Up"
      description="Curate your AM/PM skincare routines, active ingredients, and self-care rituals."
      plannedModules={[
        "Morning, evening, and weekly skincare step builder",
        "Daily AM/PM routine completion tracking",
        "Product & active ingredient notes",
      ]}
    />
  );
}
