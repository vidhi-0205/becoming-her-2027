import { PillarPlaceholder } from "@/components/layout/PillarPlaceholder";

export default function CareerPage() {
  return (
    <PillarPlaceholder
      id="placements"
      eyebrow="Career & Study"
      title="Placement HQ"
      description="Track job applications, online assessments, interview rounds, and 2027 career milestones."
      plannedModules={[
        "Application pipeline board (Saved → Applied → OA → Interview → Offer)",
        "Interview round scheduler and notes",
        "Resume, portfolio, and networking milestone tracker",
      ]}
    />
  );
}
