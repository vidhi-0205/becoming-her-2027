import { PillarPlaceholder } from "@/components/layout/PillarPlaceholder";

export default function CollegePage() {
  return (
    <PillarPlaceholder
      id="college"
      eyebrow="Pillar 03 · Academics"
      title="College & Academics"
      description="Stay ahead of coursework, assignments, exams, and semester grade targets."
      plannedModules={[
        "Course roster with credits and attendance tracking",
        "Assignment, lab, and exam deadline planner",
        "Semester GPA & milestone overview",
      ]}
    />
  );
}
