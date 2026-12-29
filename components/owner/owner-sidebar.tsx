"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Receipt,
  Settings,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { BrandLogo } from "@/components/brand-logo";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  soon?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/dashboard/owner", icon: LayoutDashboard },
  {
    label: "Properties",
    href: "/dashboard/owner/properties",
    icon: Building2,
  },
  {
    label: "Caretakers",
    href: "/dashboard/owner/caretakers",
    icon: UserCog,
  },
  {
    label: "Tenants",
    href: "/dashboard/owner/tenants",
    icon: Users,
  },
  {
    label: "Billing & Reports",
    href: "/dashboard/owner/billing",
    icon: Receipt,
  },
  {
    label: "Requests",
    href: "/dashboard/owner/requests",
    icon: MessageSquare,
  },
  {
    label: "Notices",
    href: "/dashboard/owner/notices",
    icon: Megaphone,
  },
  {
    label: "Settings",
    href: "/dashboard/owner/settings",
    icon: Settings,
  },
];

export function OwnerSidebar() {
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
    if (href === "/dashboard/owner") {
      return pathname === "/dashboard/owner";
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = !item.soon && isActive(item.href);

        if (item.soon) {
          return (
            <div
              key={item.href}
              className="flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium text-muted-foreground/70 cursor-not-allowed select-none"
              title="Coming soon"
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4" />
                {item.label}
              </span>
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                Soon
              </span>
            </div>
          );
        }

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
      {/* Mobile Top Bar */}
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
          <Link
            href="/dashboard/owner"
            className="inline-flex items-center hover:opacity-80 transition-opacity"
          >
            <BrandLogo height={26} />
          </Link>
        </div>
        <div className="flex items-center gap-1.5">
          <ThemeSwitcher />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            <LogOut className="mr-1.5 h-3.5 w-3.5" />
            {isLoggingOut ? "..." : "Logout"}
          </Button>
        </div>
      </header>

      {/* Mobile Drawer */}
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
                    href="/dashboard/owner"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center"
                  >
                    <BrandLogo height={26} />
                  </Link>
                  <p className="text-xs text-muted-foreground">Owner Portal</p>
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

      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-border lg:bg-card lg:p-4">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2 pt-1">
            <div>
              <Link
                href="/dashboard/owner"
                className="inline-flex items-center hover:opacity-80 transition-opacity"
              >
                <BrandLogo height={28} />
              </Link>
              <p className="text-xs text-muted-foreground">Owner Portal</p>
            </div>
            <div className="flex items-center gap-0.5">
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
