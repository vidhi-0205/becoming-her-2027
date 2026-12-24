import { PillarPlaceholder } from "@/components/layout/PillarPlaceholder";

export default function SettingsPage() {
  return (
    <PillarPlaceholder
      id="settings"
      eyebrow="Workspace"
      title="Settings"
      description="Manage your profile, 2027 year theme, and account preferences."
      plannedModules={[
        "Update full name, 2027 year theme, and private avatar",
        "Account security and session management",
        "Data export & workspace preferences",
      ]}
    />
  );
}
