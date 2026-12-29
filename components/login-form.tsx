"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import {
  getAccountBlockedMessage,
  getDashboardPath,
  isUserRole,
  normalizeAccountStatus,
} from "@/lib/auth/roles";
import { DemoCredentialsModal } from "@/components/auth/demo-credentials-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function LoginFormInner({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasQueryCreds = Boolean(
    searchParams.get("email") || searchParams.get("password"),
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const reason = searchParams.get("reason");
    if (reason === "on_hold" || reason === "suspended") {
      setError(getAccountBlockedMessage("on_hold"));
    } else if (reason === "removed" || reason === "revoked") {
      setError(getAccountBlockedMessage("removed"));
    }

    const qEmail = searchParams.get("email");
    const qPassword = searchParams.get("password");
    if (qEmail) setEmail(qEmail);
    if (qPassword) setPassword(qPassword);

    if ((qEmail || qPassword) && typeof window !== "undefined") {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete("email");
      cleanUrl.searchParams.delete("password");
      window.history.replaceState({}, "", cleanUrl.pathname + cleanUrl.search);
    }
  }, [searchParams]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });
      if (authError) {
        if (authError.message.toLowerCase().includes("banned")) {
          throw new Error(
            "Your account is currently suspended or access has been revoked. Please contact your building owner or administrator.",
          );
        }
        throw authError;
      }

      const userId = authData.user?.id;
      if (!userId) {
        throw new Error("Could not retrieve user session. Please try again.");
      }

      let profile: { role: string; status?: string | null } | null = null;
      const { data: profileWithStatus, error: profileError } = await supabase
        .from("profiles")
        .select("role, status")
        .eq("id", userId)
        .single();

      if (profileError) {
        if (
          profileError.code === "42703" ||
          profileError.message?.toLowerCase().includes("status")
        ) {
          const { data: legacyProfile, error: legacyError } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", userId)
            .single();
          if (legacyError || !legacyProfile) {
            throw new Error(
              legacyError?.message ||
                "Could not load your user profile. Please contact your administrator.",
            );
          }
          profile = { role: legacyProfile.role as string, status: "active" };
        } else {
          throw new Error(
            profileError.message ||
              "Could not load your user profile. Please contact your administrator.",
          );
        }
      } else {
        profile = profileWithStatus as { role: string; status?: string | null };
      }

      if (!profile || !isUserRole(profile.role)) {
        await supabase.auth.signOut();
        throw new Error("Your account role is not configured properly.");
      }

      const accountStatus = normalizeAccountStatus(profile.status);
      if (accountStatus !== "active") {
        await supabase.auth.signOut();
        throw new Error(getAccountBlockedMessage(accountStatus));
      }

      router.push(getDashboardPath(profile.role));
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <DemoCredentialsModal
        defaultOpen={!hasQueryCreds}
        onSelectAccount={(demoEmail, demoPassword) => {
          setEmail(demoEmail);
          setPassword(demoPassword);
          setError(null);
        }}
      />

      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Welcome back to VaratiyaDesk
        </h1>
        <p className="text-sm text-muted-foreground">
          Sign in with your assigned credentials to access your dashboard.
        </p>
      </div>

      <form onSubmit={handleLogin} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            required
            disabled={isLoading}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/auth/forgot-password"
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              disabled={isLoading}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-0 top-0 flex h-10 w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Button type="submit" className="h-10 w-full" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Log In
              <ArrowRight className="ml-2 h-4 w-4" />
            </>
          )}
        </Button>
      </form>

      <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-foreground/70" />
          <p>
            <span className="font-medium text-foreground">
              Need an account?
            </span>{" "}
            Accounts are provisioned directly by your building owner or
            administrator. Please contact them to receive your login
            credentials.
          </p>
        </div>
      </div>
    </div>
  );
}

export function LoginForm(props: React.ComponentPropsWithoutRef<"div">) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-10 w-full animate-pulse rounded-md bg-muted" />
          <div className="h-10 w-full animate-pulse rounded-md bg-muted" />
        </div>
      }
    >
      <LoginFormInner {...props} />
    </Suspense>
  );
}
