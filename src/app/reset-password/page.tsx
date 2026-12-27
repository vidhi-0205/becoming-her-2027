"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button, Input, LoadingState } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();

  const [checkingSession, setCheckingSession] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setHasSession(Boolean(data.user));
      setCheckingSession(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        setErrorMessage(error.message);
        setIsSubmitting(false);
        return;
      }

      await supabase.auth.signOut();
      router.push("/login?reset=1");
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to update password."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Becoming Her — 2027"
      title="Choose a new password"
      subtitle="Set a new password for your Becoming Her account."
      footerText="Back to"
      footerLinkLabel="Sign in"
      footerLinkHref="/login"
    >
      {checkingSession ? (
        <LoadingState compact message="Verifying your reset link..." />
      ) : !hasSession ? (
        <div className="space-y-4 py-2 text-center">
          <p className="text-sm leading-relaxed text-ink-muted">
            This password reset link is invalid or has expired. Please request a
            new reset link to continue.
          </p>
          <Link href="/forgot-password" className="block">
            <Button variant="outline" className="w-full">
              Request New Reset Link
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose/30 bg-blush/70 px-3.5 py-2.5 text-xs leading-relaxed text-rose-deep"
            >
              {errorMessage}
            </div>
          )}

          <Input
            id="reset-password"
            type="password"
            label="New Password"
            autoComplete="new-password"
            placeholder="At least 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isSubmitting}
            required
          />

          <Input
            id="reset-confirm-password"
            type="password"
            label="Confirm New Password"
            autoComplete="new-password"
            placeholder="Repeat new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={isSubmitting}
            required
          />

          <Button
            type="submit"
            size="lg"
            className="w-full mt-2"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Updating password...</span>
              </>
            ) : (
              <span>Save New Password</span>
            )}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
