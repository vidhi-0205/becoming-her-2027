import type { ReactNode } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Card } from "@/components/ui";

interface AuthShellProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  footerText: string;
  footerLinkLabel: string;
  footerLinkHref: string;
}

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footerText,
  footerLinkLabel,
  footerLinkHref,
}: AuthShellProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        {/* Editorial Brand Mark */}
        <div className="text-center space-y-2">
          <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-blush/70 text-rose-deep">
            <Sparkles className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <p className="text-[11px] font-medium tracking-[0.22em] text-rose-deep uppercase">
            {eyebrow}
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-ink-muted">{subtitle}</p>
        </div>

        {/* Form Card */}
        <Card tone="surface" className="p-7 sm:p-8">
          {children}
        </Card>

        {/* Footer Switch Link */}
        <p className="text-center text-sm text-ink-muted">
          {footerText}{" "}
          <Link
            href={footerLinkHref}
            className="font-medium text-rose-deep underline-offset-4 hover:underline"
          >
            {footerLinkLabel}
          </Link>
        </p>
      </div>
    </div>
  );
}
