import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Flame,
  Home as HomeIcon,
  KeyRound,
  Receipt,
  ShieldCheck,
  UserPlus,
  Users,
  Wrench,
  Zap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getDashboardPath, isUserRole } from "@/lib/auth/roles";
import { hasEnvVars } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ThemeSwitcher } from "@/components/theme-switcher";

async function resolveUserDashboardPath(): Promise<string | null> {
  if (!hasEnvVars) return null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) return null;

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profileError || !profile || !isUserRole(profile.role)) {
      return "/dashboard/owner";
    }

    return getDashboardPath(profile.role);
  } catch {
    return null;
  }
}

async function NavAuthActions() {
  const dashboardPath = await resolveUserDashboardPath();

  if (dashboardPath) {
    return (
      <Button asChild size="sm" className="shrink-0">
        <Link href={dashboardPath}>
          Go to Dashboard
          <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
        </Link>
      </Button>
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <Button asChild variant="ghost" size="sm">
        <Link href="/auth/login">Log In</Link>
      </Button>
      <Button asChild size="sm">
        <Link href="/auth/sign-up">Get Started</Link>
      </Button>
    </div>
  );
}

function NavAuthFallback() {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <div className="h-8 w-16 animate-pulse rounded-md bg-muted" />
      <div className="h-8 w-24 animate-pulse rounded-md bg-muted" />
    </div>
  );
}

async function HeroPrimaryCta() {
  const dashboardPath = await resolveUserDashboardPath();

  return (
    <Button asChild size="lg" className="h-11 px-6">
      <Link href={dashboardPath ?? "/auth/sign-up"}>
        {dashboardPath ? "Go to Dashboard" : "Start Managing Free"}
        <ArrowRight className="ml-2 h-4 w-4" />
      </Link>
    </Button>
  );
}

function HeroPrimaryCtaFallback() {
  return (
    <Button asChild size="lg" className="h-11 px-6">
      <Link href="/auth/sign-up">
        Start Managing Free
        <ArrowRight className="ml-2 h-4 w-4" />
      </Link>
    </Button>
  );
}

const FEATURES = [
  {
    title: "Multi-Property & Unit Tracking",
    description:
      "Manage buildings, flats, plots, and occupancy status in real time from a single clean dashboard.",
    icon: Building2,
  },
  {
    title: "Unified Monthly Invoices",
    description:
      "Combine base rent with Gas, Water, Electricity, and Service charges into one printable PDF receipt.",
    icon: Receipt,
  },
  {
    title: "Caretaker Collection Workflow",
    description:
      "Assign caretakers to buildings so they can record payments and update variable meter bills on the go.",
    icon: ClipboardCheck,
  },
  {
    title: "Direct Tenant Onboarding",
    description:
      "Owners create tenant accounts directly with instant credentials—zero messy signup friction.",
    icon: UserPlus,
  },
  {
    title: "Maintenance & Complaint Desk",
    description:
      "Tenants report issues with clear status tracking from Pending to In Progress and Resolved.",
    icon: Wrench,
  },
  {
    title: "Instant Notices & Alerts",
    description:
      "Broadcast building announcements and automated billing alerts directly via the Notification Bell.",
    icon: Bell,
  },
] as const;

const STEPS = [
  {
    step: "01",
    title: "Set up properties & units",
    description:
      "Add your buildings, define each flat with base rent, and monitor vacant vs. occupied status instantly.",
  },
  {
    step: "02",
    title: "Assign caretakers & tenants",
    description:
      "Link caretakers to buildings and onboard tenants directly so everyone sees only what matters to them.",
  },
  {
    step: "03",
    title: "Bill, collect & track",
    description:
      "Generate monthly invoices with utility charges, log payments, and resolve maintenance requests smoothly.",
  },
] as const;

const ROLES = [
  {
    name: "Property Owner",
    tagline: "Full visibility across every building, unit, and taka.",
    icon: ShieldCheck,
    accent: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    points: [
      "Monitor occupancy, collected rent, and dues in real time",
      "Assign caretakers and onboard tenants with instant access",
      "Broadcast notices and export unified monthly invoices",
    ],
  },
  {
    name: "Caretaker",
    tagline: "Simple day-to-day tools for on-site building management.",
    icon: KeyRound,
    accent: "bg-slate-500/10 text-slate-700 dark:text-slate-300",
    points: [
      "Update variable utility meter bills every billing cycle",
      "Record full or partial rent payments with instant receipts",
      "Track and follow up on tenant maintenance requests",
    ],
  },
  {
    name: "Tenant",
    tagline: "Transparent bills, receipts, and faster issue resolution.",
    icon: Users,
    accent: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
    points: [
      "View itemized monthly rent and utility breakdowns",
      "Download printable payment receipts whenever needed",
      "Submit maintenance complaints and track live status",
    ],
  },
] as const;

export default function Home() {
  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      {/* Minimal Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 text-sm font-semibold tracking-tight"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm">
              <Building2 className="h-4 w-4" />
            </span>
            <span className="text-base font-semibold">VaratiyaDesk</span>
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex"
          >
            <a
              href="#features"
              className="transition-colors hover:text-foreground"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="transition-colors hover:text-foreground"
            >
              How It Works
            </a>
            <a
              href="#roles"
              className="transition-colors hover:text-foreground"
            >
              Roles
            </a>
          </nav>

          <Suspense fallback={<NavAuthFallback />}>
            <NavAuthActions />
          </Suspense>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative border-b border-border/60">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.08),transparent_60%)]"
          />
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-28">
            {/* Left Copy */}
            <div className="space-y-6 lg:col-span-6">
              <Badge
                variant="secondary"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Smart Rental &amp; Property Management
              </Badge>

              <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-5xl sm:leading-[1.1]">
                Manage Flats, Rent &amp; Utilities Without the Paperwork.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                One unified platform for Property Owners, Caretakers, and
                Tenants—automate monthly invoices, track utility bills, collect
                rent, and resolve maintenance requests effortlessly.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Suspense fallback={<HeroPrimaryCtaFallback />}>
                  <HeroPrimaryCta />
                </Suspense>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-11 px-6"
                >
                  <a href="#features">Explore Features</a>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Built for Dhaka landlords
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Role-based dashboards
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Printable BDT receipts
                </span>
              </div>
            </div>

            {/* Right Preview Card */}
            <div className="relative lg:col-span-6">
              <div className="relative mx-auto max-w-md lg:ml-auto lg:mr-0">
                {/* Floating live notification pill */}
                <div className="mb-3 flex justify-end">
                  <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs shadow-sm">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <Bell className="h-3 w-3" />
                    </span>
                    <span className="font-medium text-foreground">
                      Rent payment recorded
                    </span>
                    <span className="text-muted-foreground">&middot; 2m ago</span>
                  </div>
                </div>

                {/* Mockup Card */}
                <div className="rounded-2xl border border-border bg-card p-5 shadow-lg shadow-slate-900/5 sm:p-6">
                  <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        <HomeIcon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          Greenview Apartments &bull; Flat 4B
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Monthly Invoice &middot; December 2026
                        </p>
                      </div>
                    </div>
                    <Badge className="shrink-0 gap-1 border-emerald-500/20 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400">
                      <CheckCircle2 className="h-3 w-3" />
                      Paid
                    </Badge>
                  </div>

                  <div className="divide-y divide-border/70 py-2 text-sm">
                    <div className="flex items-center justify-between py-2.5">
                      <span className="flex items-center gap-2.5 text-muted-foreground">
                        <FileText className="h-4 w-4 text-slate-500" />
                        Base Rent
                      </span>
                      <span className="font-medium tabular-nums">৳22,000</span>
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="flex items-center gap-2.5 text-muted-foreground">
                        <Flame className="h-4 w-4 text-amber-500" />
                        Titas Gas
                      </span>
                      <span className="font-medium tabular-nums">৳1,080</span>
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="flex items-center gap-2.5 text-muted-foreground">
                        <Zap className="h-4 w-4 text-sky-500" />
                        DESCO Electricity
                      </span>
                      <span className="font-medium tabular-nums">৳2,450</span>
                    </div>
                  </div>

                  <div className="mt-1 flex items-center justify-between rounded-xl bg-muted/60 px-4 py-3">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        Total Settled
                      </p>
                      <p className="text-lg font-bold tabular-nums tracking-tight">
                        ৳25,530
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground shadow-sm">
                      <Receipt className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      PDF Receipt
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Features Grid */}
        <section
          id="features"
          className="scroll-mt-16 border-b border-border/60 py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Features
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                Everything you need to run your buildings calmly
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Purpose-built workflows for monthly rent, utility bills,
                caretaker coordination, and tenant communication.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ title, description, icon: Icon }) => (
                <article
                  key={title}
                  className="group rounded-xl border border-border bg-card p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/30 hover:shadow-md"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-muted/60 text-foreground transition-colors group-hover:border-emerald-500/30 group-hover:bg-emerald-500/10 group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold tracking-tight">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="scroll-mt-16 border-b border-border/60 bg-muted/30 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                How It Works
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                Up and running in three simple steps
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {STEPS.map(({ step, title, description }) => (
                <div
                  key={step}
                  className="rounded-xl border border-border bg-card p-6"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/10 text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {step}
                  </span>
                  <h3 className="mt-4 text-base font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Role-Based Workflow Section */}
        <section id="roles" className="scroll-mt-16 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Roles
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                Tailored dashboards for every person in the building
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Each role gets a focused workspace backed by secure permissions
                so sensitive property records stay protected.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
              {ROLES.map(({ name, tagline, icon: Icon, accent, points }) => (
                <div
                  key={name}
                  className="flex flex-col rounded-xl border border-border bg-card p-6 transition-shadow hover:shadow-md"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold">{name}</h3>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">{tagline}</p>

                  <ul className="mt-5 space-y-2.5 border-t border-border/70 pt-5 text-sm">
                    {points.map((point) => (
                      <li key={point} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-foreground/90">{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-border bg-muted/20">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 py-10 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <Link
              href="/"
              className="flex items-center gap-2 text-sm font-semibold"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-600 text-white">
                <Building2 className="h-3.5 w-3.5" />
              </span>
              VaratiyaDesk
            </Link>
            <p className="text-xs text-muted-foreground">
              Built with Next.js &amp; Supabase &bull; Dhaka, Bangladesh
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-muted-foreground">
            <a
              href="#features"
              className="transition-colors hover:text-foreground"
            >
              Features
            </a>
            <a
              href="#roles"
              className="transition-colors hover:text-foreground"
            >
              Roles
            </a>
            <Link
              href="/auth/login"
              className="transition-colors hover:text-foreground"
            >
              Log In
            </Link>
            <Link
              href="/auth/sign-up"
              className="transition-colors hover:text-foreground"
            >
              Get Started
            </Link>
            <ThemeSwitcher />
          </div>
        </div>
      </footer>
    </div>
  );
}
