"use client";

import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { BrandLogo } from "@/components/brand-logo";
import { NotificationBell } from "@/components/notification-bell";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isTenantDashboard = pathname.startsWith("/dashboard/tenant");

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 w-full border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center hover:opacity-80 transition-opacity"
          >
            <BrandLogo height={28} />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationBell />
            <ThemeSwitcher />
            <Suspense
              fallback={
                <div className="h-8 w-24 animate-pulse rounded-md bg-muted" />
              }
            >
              <AuthButton hideGreeting={isTenantDashboard} />
            </Suspense>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>

      <footer className="w-full border-t border-border py-6 text-center text-xs text-muted-foreground">
        VaratiyaDesk &middot; Rental &amp; Property Management for Dhaka
      </footer>
    </div>
  );
}
