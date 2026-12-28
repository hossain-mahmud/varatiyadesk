"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Receipt,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { BrandLogo } from "@/components/brand-logo";
import { NotificationBell } from "@/components/notification-bell";

const NAV_ITEMS = [
  { label: "Overview", href: "/dashboard/caretaker", icon: LayoutDashboard },
  {
    label: "Billing & Collection",
    href: "/dashboard/caretaker/billing",
    icon: Receipt,
  },
  {
    label: "Requests",
    href: "/dashboard/caretaker/requests",
    icon: MessageSquare,
  },
  {
    label: "Notices",
    href: "/dashboard/caretaker/notices",
    icon: Megaphone,
  },
];

export function CaretakerSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/auth/login");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const isActive = (href: string) => {
    if (href === "/dashboard/caretaker") {
      return pathname === "/dashboard/caretaker";
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card px-4 lg:hidden">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>
          <Link href="/dashboard/caretaker" className="inline-flex items-center">
            <BrandLogo height={26} />
          </Link>
        </div>
        <div className="flex items-center gap-1.5">
          <NotificationBell />
          <ThemeSwitcher />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            <LogOut className="mr-1.5 h-3.5 w-3.5" />
            Logout
          </Button>
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 flex w-64 flex-col justify-between border-r border-border bg-card p-4 shadow-xl">
            <div className="space-y-6">
              <div className="flex items-center justify-between px-1">
                <div>
                  <Link
                    href="/dashboard/caretaker"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center"
                  >
                    <BrandLogo height={26} />
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    Caretaker Portal
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              {renderNavLinks(() => setMobileOpen(false))}
            </div>
            <div className="border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                className="w-full justify-start"
                onClick={handleLogout}
                disabled={isLoggingOut}
              >
                <LogOut className="mr-2 h-4 w-4" />
                {isLoggingOut ? "Logging out..." : "Logout"}
              </Button>
            </div>
          </aside>
        </div>
      )}

      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-border lg:bg-card lg:p-4">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2 pt-1">
            <div>
              <Link
                href="/dashboard/caretaker"
                className="inline-flex items-center hover:opacity-80 transition-opacity"
              >
                <BrandLogo height={28} />
              </Link>
              <p className="text-xs text-muted-foreground">Caretaker Portal</p>
            </div>
            <div className="flex items-center gap-0.5">
              <NotificationBell />
              <ThemeSwitcher />
            </div>
          </div>
          {renderNavLinks()}
        </div>
        <div className="border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            className="w-full justify-start"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            <LogOut className="mr-2 h-4 w-4" />
            {isLoggingOut ? "Logging out..." : "Logout"}
          </Button>
        </div>
      </aside>
    </>
  );
}
