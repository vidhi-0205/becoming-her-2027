"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button, Input } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { getAuthRedirectBaseUrl } from "@/lib/supabase/url";

export default function ForgotPasswordPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const siteUrl = getAuthRedirectBaseUrl();

      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
      });

      if (error) {
        setErrorMessage(error.message);
        setIsSubmitting(false);
        return;
      }

      setSentTo(trimmedEmail);
      setIsSubmitting(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to send reset link right now."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Becoming Her — 2027"
      title="Reset your password"
      subtitle="Enter your email and we will send you a secure link to choose a new password."
      footerText="Remembered your password?"
      footerLinkLabel="Back to sign in"
      footerLinkHref="/login"
    >
      {sentTo ? (
        <div className="space-y-4 py-2 text-center">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-sage/15 text-sage">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Check your inbox
            </h2>
            <p className="text-sm leading-relaxed text-ink-muted">
              If an account exists for{" "}
              <span className="font-medium text-ink">{sentTo}</span>, we sent a
              password reset link. Open the link from your email to set a new
              password.
            </p>
          </div>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => router.push("/login")}
          >
            Back to Sign In
          </Button>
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
            id="forgot-email"
            type="email"
            label="Email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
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
                <span>Sending reset link...</span>
              </>
            ) : (
              <span>Send Reset Link</span>
            )}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
