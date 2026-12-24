import { PillarPlaceholder } from "@/components/layout/PillarPlaceholder";

export default function CalendarPage() {
  return (
    <PillarPlaceholder
      id="calendar"
      eyebrow="Workspace"
      title="Calendar"
      description="See your upcoming interviews, college exams, deadlines, and personal time-blocks in one calm view."
      plannedModules={[
        "Unified monthly & weekly calendar view",
        "Automatic surfacing of academic deadlines and interview rounds",
        "Custom personal events & study blocks",
      ]}
    />
  );
}
