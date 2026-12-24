import {
  BarChart3,
  Briefcase,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Code2,
  Compass,
  GraduationCap,
  Heart,
  LayoutDashboard,
  Settings,
  Sparkles,
} from "lucide-react";
import type { NavSectionId } from "@/types";

interface NavIconProps {
  id: NavSectionId;
  className?: string;
}

export function NavIcon({ id, className = "h-4 w-4" }: NavIconProps) {
  switch (id) {
    case "dashboard":
      return <LayoutDashboard className={className} strokeWidth={1.75} />;
    case "planner":
      return <CalendarCheck2 className={className} strokeWidth={1.75} />;
    case "habits":
      return <CheckCircle2 className={className} strokeWidth={1.75} />;
    case "goals":
      return <Compass className={className} strokeWidth={1.75} />;
    case "dsa":
      return <Code2 className={className} strokeWidth={1.75} />;
    case "placements":
      return <Briefcase className={className} strokeWidth={1.75} />;
    case "college":
      return <GraduationCap className={className} strokeWidth={1.75} />;
    case "wellness":
      return <Heart className={className} strokeWidth={1.75} />;
    case "glow-up":
      return <Sparkles className={className} strokeWidth={1.75} />;
    case "calendar":
      return <Calendar className={className} strokeWidth={1.75} />;
    case "analytics":
      return <BarChart3 className={className} strokeWidth={1.75} />;
    case "settings":
      return <Settings className={className} strokeWidth={1.75} />;
  }
}
