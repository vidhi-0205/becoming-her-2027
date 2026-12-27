"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button, Input, LoadingState } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

function getSafeRedirectPath(rawNext: string | null): string {
  if (!rawNext) return "/";
  return rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
}

function mapAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password. Please check your credentials and try again.";
  }
  if (lower.includes("email not confirmed")) {
    return "Please confirm your email address from your inbox before signing in.";
  }
  return message;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const isVerified = searchParams.get("verified") === "1";
  const isPasswordReset = searchParams.get("reset") === "1";
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    searchParams.get("error") === "auth_callback_failed"
      ? "Email verification could not be completed. Please sign in or try again."
      : null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setErrorMessage("Please enter your password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        setErrorMessage(mapAuthError(error.message));
        setIsSubmitting(false);
        return;
      }

      const nextPath = getSafeRedirectPath(searchParams.get("next"));
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to sign in right now."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {(isVerified || isPasswordReset) && !errorMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-sage/35 bg-sage/15 px-3.5 py-2.5 text-xs leading-relaxed text-ink"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-sage" />
          <span>
            {isPasswordReset
              ? "Your password has been updated. Please sign in with your new password."
              : "Your email has been verified. Please sign in to continue."}
          </span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose/30 bg-blush/70 px-3.5 py-2.5 text-xs leading-relaxed text-rose-deep"
        >
          {errorMessage}
        </div>
      )}

      <Input
        id="login-email"
        type="email"
        label="Email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        disabled={isSubmitting}
        required
      />

      <div className="space-y-1.5">
        <Input
          id="login-password"
          type="password"
          label="Password"
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={isSubmitting}
          required
        />
        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-rose-deep hover:underline underline-offset-4"
          >
            Forgot password?
          </Link>
        </div>
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full mt-2"
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Signing in...</span>
          </>
        ) : (
          <span>Enter My 2027 Space</span>
        )}
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="Becoming Her — 2027"
      title="Welcome back"
      subtitle="Sign in to continue your 2027 chapter across career, wellness, and daily rituals."
      footerText="New to Becoming Her?"
      footerLinkLabel="Create your space"
      footerLinkHref="/signup"
    >
      <Suspense fallback={<LoadingState message="Preparing sign in..." />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
