import type { NavItemConfig } from "@/types";

export const NAVIGATION_ITEMS: NavItemConfig[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    shortLabel: "Home",
    href: "/",
    group: "core",
    description: "Your daily editorial desk, priorities, and 2027 pulse.",
  },
  {
    id: "planner",
    label: "Daily Planner",
    shortLabel: "Planner",
    href: "/planner",
    group: "core",
    description: "Intentions, daily priorities, and cross-pillar tasks.",
  },
  {
    id: "habits",
    label: "Habits",
    shortLabel: "Habits",
    href: "/habits",
    group: "core",
    description: "Daily non-negotiables, streaks, and gentle consistency.",
  },
  {
    id: "goals",
    label: "Goals & Manifestation",
    shortLabel: "Goals",
    href: "/goals",
    group: "core",
    description: "2027 yearly goals, milestones, and manifestation notes.",
  },
  {
    id: "dsa",
    label: "DSA & LeetCode",
    shortLabel: "DSA",
    href: "/dsa",
    group: "growth",
    description: "Problem log, pattern mastery, and spaced-repetition revisions.",
  },
  {
    id: "placements",
    label: "Placement HQ",
    shortLabel: "Placements",
    href: "/career",
    group: "growth",
    description: "Applications, interview rounds, resume milestones, and offers.",
  },
  {
    id: "college",
    label: "College",
    shortLabel: "College",
    href: "/college",
    group: "growth",
    description: "Semesters, courses, attendance, assignments, and exams.",
  },
  {
    id: "wellness",
    label: "Health & Wellness",
    shortLabel: "Wellness",
    href: "/wellness",
    group: "life",
    description: "Hydration logs, sleep, movement, and mindful energy.",
  },
  {
    id: "glow-up",
    label: "Glow Up",
    shortLabel: "Glow Up",
    href: "/glow-up",
    group: "life",
    description: "AM/PM skincare rituals, self-care, and personal aesthetics.",
  },
  {
    id: "calendar",
    label: "Calendar",
    shortLabel: "Calendar",
    href: "/calendar",
    group: "system",
    description: "Unified schedule for interviews, exams, and time-blocks.",
  },
  {
    id: "analytics",
    label: "Analytics",
    shortLabel: "Analytics",
    href: "/analytics",
    group: "system",
    description: "Weekly consistency, DSA velocity, and wellness insights.",
  },
  {
    id: "settings",
    label: "Settings",
    shortLabel: "Settings",
    href: "/settings",
    group: "system",
    description: "Profile details, 2027 year theme, and account preferences.",
  },
];

export const NAV_GROUPS: Array<{
  key: NavItemConfig["group"];
  label: string;
}> = [
  { key: "core", label: "Daily & Vision" },
  { key: "growth", label: "Career & Study" },
  { key: "life", label: "Wellness & Rituals" },
  { key: "system", label: "Workspace" },
];
