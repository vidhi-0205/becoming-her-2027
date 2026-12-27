"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button, Input } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setErrorMessage("Please enter your name (at least 2 characters).");
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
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
      const siteUrl = (
        process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
      ).replace(/\/+$/, "");
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            full_name: trimmedName,
          },
          emailRedirectTo: `${siteUrl}/auth/callback?next=/login`,
        },
      });

      if (error) {
        setErrorMessage(error.message);
        setIsSubmitting(false);
        return;
      }

      // Profile is created automatically by the Postgres handle_new_user() trigger.
      if (data.session) {
        router.push("/");
        router.refresh();
        return;
      }

      setConfirmationSentTo(trimmedEmail);
      setIsSubmitting(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to create account."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Becoming Her — 2027"
      title="Begin your 2027"
      subtitle="Create your private, cloud-synced Life OS account."
      footerText="Already have an account?"
      footerLinkLabel="Sign in"
      footerLinkHref="/login"
    >
      {confirmationSentTo ? (
        <div className="space-y-4 text-center py-2">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-sage/15 text-sage">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Check your inbox
            </h2>
            <p className="text-sm leading-relaxed text-ink-muted">
              We sent a confirmation link to{" "}
              <span className="font-medium text-ink">{confirmationSentTo}</span>
              . Verify your email, then sign in to enter your workspace.
            </p>
          </div>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => router.push("/login")}
          >
            Go to Sign In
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
            id="signup-name"
            type="text"
            label="Full Name"
            autoComplete="name"
            placeholder="Your name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            disabled={isSubmitting}
            required
          />

          <Input
            id="signup-email"
            type="email"
            label="Email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isSubmitting}
            required
          />

          <Input
            id="signup-password"
            type="password"
            label="Password"
            autoComplete="new-password"
            placeholder="At least 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isSubmitting}
            required
          />

          <Input
            id="signup-confirm-password"
            type="password"
            label="Confirm Password"
            autoComplete="new-password"
            placeholder="Repeat password"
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
                <span>Creating your space...</span>
              </>
            ) : (
              <span>Create Account</span>
            )}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
