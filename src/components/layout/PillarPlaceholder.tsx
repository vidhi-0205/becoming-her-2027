import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
} from "@/components/ui";
import type { NavSectionId } from "@/types";
import { NavIcon } from "./NavIcon";

interface PillarPlaceholderProps {
  id: NavSectionId;
  eyebrow: string;
  title: string;
  description: string;
  plannedModules: string[];
}

export function PillarPlaceholder({
  id,
  eyebrow,
  title,
  description,
  plannedModules,
}: PillarPlaceholderProps) {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        action={
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-champagne/50"
          >
            <ArrowLeft className="h-4 w-4 text-ink-muted" />
            <span>Back to Dashboard</span>
          </Link>
        }
      />

      <Card tone="surface" className="max-w-2xl">
        <CardHeader>
          <div className="mb-2 flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blush/70 text-rose-deep">
              <NavIcon id={id} className="h-5 w-5" />
            </div>
            <Badge tone="lavender">Ready for Build</Badge>
          </div>
          <CardTitle>Module Workspace Initialized</CardTitle>
          <CardDescription>
            This route, its PostgreSQL tables, RLS policies, and editorial
            components are ready for full module implementation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="mb-3 text-xs font-medium tracking-wider text-ink-subtle uppercase">
            Planned Capabilities
          </p>
          <ul className="space-y-2 text-sm text-ink-muted">
            {plannedModules.map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <span className="h-1.5 w-1.5 rounded-full bg-rose" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
