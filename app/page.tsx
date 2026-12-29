import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  KeyRound,
  Receipt,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getDashboardPath, isUserRole } from "@/lib/auth/roles";
import { hasEnvVars } from "@/lib/utils";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const HERO_IMAGE_URL =
  "https://images.unsplash.com/photo-1758448511578-ec292173b70c?q=80&w=880&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D";

const SHOWCASE_IMAGE_ONE =
  "https://images.unsplash.com/photo-1758193431393-0aead94a6a1b?q=80&w=806&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D";

const SHOWCASE_IMAGE_TWO =
  "https://images.unsplash.com/photo-1632398461363-741a64493ab6?q=80&w=738&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D";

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

async function NavAuthButton() {
  const dashboardPath = await resolveUserDashboardPath();

  return (
    <Button asChild size="sm" className="shrink-0">
      <Link href={dashboardPath ?? "/auth/login"}>
        {dashboardPath ? "Go to Dashboard" : "Log In"}
        <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
      </Link>
    </Button>
  );
}

function NavAuthFallback() {
  return <div className="h-8 w-24 shrink-0 animate-pulse rounded-md bg-muted" />;
}

async function HeroPrimaryCta() {
  const dashboardPath = await resolveUserDashboardPath();

  return (
    <Button asChild size="lg" className="h-11 px-6">
      <Link href={dashboardPath ?? "/auth/login"}>
        {dashboardPath ? "Go to Dashboard" : "Log In to Portal"}
        <ArrowRight className="ml-2 h-4 w-4" />
      </Link>
    </Button>
  );
}

function HeroPrimaryCtaFallback() {
  return (
    <Button asChild size="lg" className="h-11 px-6">
      <Link href="/auth/login">
        Log In to Portal
        <ArrowRight className="ml-2 h-4 w-4" />
      </Link>
    </Button>
  );
}

const FEATURES = [
  {
    title: "Multi-Property Management",
    description:
      "Organize buildings, flats, and plots with live occupancy visibility from one clean dashboard.",
    icon: Building2,
  },
  {
    title: "Automated Monthly Utility & Rent Invoices (৳)",
    description:
      "Combine base rent with Gas, Water, Electricity, and Service charges into printable BDT receipts.",
    icon: Receipt,
  },
  {
    title: "Caretaker Collection Workflow",
    description:
      "Assign caretakers to buildings to log full or partial rent payments and update meter bills on site.",
    icon: ClipboardCheck,
  },
  {
    title: "Maintenance Desk",
    description:
      "Tenants report issues directly with clear status tracking from Pending to In Progress and Resolved.",
    icon: Wrench,
  },
  {
    title: "Instant Notifications",
    description:
      "Broadcast building notices and billing updates right through the in-app Notification Bell.",
    icon: Bell,
  },
] as const;

const ROLES = [
  {
    name: "Property Owner",
    tagline: "Complete oversight across every building, unit, and taka.",
    icon: ShieldCheck,
    points: [
      "Track occupancy, monthly collections, and pending dues in real time",
      "Provision caretaker and tenant accounts directly with zero friction",
      "Broadcast building notices and review unified monthly invoices",
    ],
  },
  {
    name: "Caretaker",
    tagline: "Focused tools for smooth on-site building operations.",
    icon: KeyRound,
    points: [
      "Update variable utility meter bills each billing cycle",
      "Record rent collections with instant receipt tracking",
      "Respond to and update tenant maintenance requests",
    ],
  },
  {
    name: "Tenant",
    tagline: "Clear itemized bills and faster issue resolution.",
    icon: Users,
    points: [
      "View monthly rent and utility breakdowns anytime",
      "Access printable payment receipts for every cycle",
      "Submit maintenance complaints and follow live status updates",
    ],
  },
] as const;

export default function Home() {
  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center transition-opacity hover:opacity-85"
          >
            <BrandLogo height={28} />
          </Link>

          <div className="flex items-center gap-2 sm:gap-5">
            <nav
              aria-label="Primary"
              className="hidden items-center gap-6 text-sm font-medium text-muted-foreground sm:flex"
            >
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
            </nav>

            <div className="flex items-center gap-2">
              <ThemeSwitcher />
              <Suspense fallback={<NavAuthFallback />}>
                <NavAuthButton />
              </Suspense>
            </div>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="border-b border-border">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
            {/* Left Copy */}
            <div className="space-y-6 lg:col-span-6">
              <Badge
                variant="secondary"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                Private Property Management Portal
              </Badge>

              <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-5xl sm:leading-[1.1]">
                Manage Flats, Rent &amp; Utilities Without the Paperwork.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                A unified workspace for Property Owners, Caretakers, and Tenants
                in Dhaka—automate monthly invoices, track utility bills, collect
                rent, and resolve maintenance requests effortlessly.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Suspense fallback={<HeroPrimaryCtaFallback />}>
                  <HeroPrimaryCta />
                </Suspense>
              </div>

              <p className="text-xs text-muted-foreground">
                Invite-only access &middot; Accounts are provisioned directly by
                your building owner or administrator.
              </p>
            </div>

            {/* Right Architectural Visual + Floating UI Status Card */}
            <div className="relative lg:col-span-6">
              <div className="relative mx-auto max-w-lg lg:ml-auto lg:mr-0">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border bg-muted shadow-lg sm:aspect-[5/4]">
                  <Image
                    src={HERO_IMAGE_URL}
                    alt="Modern residential apartment building"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent"
                  />
                </div>

                {/* Floating Live Status Card */}
                <div className="relative mx-4 -mt-12 rounded-xl border border-border bg-card/95 p-4 shadow-xl backdrop-blur-md sm:mx-6 sm:-mt-16 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        Greenview Apartments &bull; Flat 4B
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Live Rent &amp; Utility Status &middot; Dec 2026
                      </p>
                    </div>
                    <Badge
                      variant="secondary"
                      className="shrink-0 gap-1 text-xs"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Paid
                    </Badge>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3 border-t border-border pt-3 text-xs">
                    <div>
                      <p className="text-muted-foreground">Base Rent</p>
                      <p className="mt-0.5 font-semibold tabular-nums">
                        ৳22,000
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Utilities</p>
                      <p className="mt-0.5 font-semibold tabular-nums">
                        ৳3,530
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-muted-foreground">Total</p>
                      <p className="mt-0.5 font-bold tabular-nums">৳25,530</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature & Property Showcase Section */}
        <section id="features" className="scroll-mt-16 border-b border-border py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Platform Capabilities
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                Built for calm, transparent building operations
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Every workflow needed to manage residential flats, utility
                charges, rent collection, and tenant support in one place.
              </p>
            </div>

            {/* 5 Core Feature Cards */}
            <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ title, description, icon: Icon }) => (
                <article
                  key={title}
                  className="rounded-xl border border-border bg-card p-6 transition-shadow hover:shadow-md"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-muted text-foreground">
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

              {/* Summary highlight card filling the 6th grid slot neatly */}
              <div className="flex flex-col justify-between rounded-xl border border-border bg-muted/50 p-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Dhaka-Ready
                  </p>
                  <h3 className="mt-2 text-base font-semibold tracking-tight">
                    Designed around local rent &amp; utility workflows
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Track Titas Gas, WASA Water, DESCO/DPDC Electricity, and
                    service charges in BDT (৳) alongside monthly rent.
                  </p>
                </div>
                <div className="mt-5">
                  <Button asChild variant="outline" size="sm">
                    <Link href="/auth/login">
                      Access Portal
                      <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>

            {/* Architectural & Interior Visual Showcase */}
            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
              <figure className="group overflow-hidden rounded-2xl border border-border bg-card">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                  <Image
                    src={SHOWCASE_IMAGE_ONE}
                    alt="Modern residential building exterior"
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <figcaption className="flex items-center justify-between gap-4 p-5">
                  <div>
                    <p className="text-sm font-semibold">
                      Portfolio-wide visibility
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Monitor buildings, floors, and unit occupancy across Dhaka.
                    </p>
                  </div>
                  <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                </figcaption>
              </figure>

              <figure className="group overflow-hidden rounded-2xl border border-border bg-card">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                  <Image
                    src={SHOWCASE_IMAGE_TWO}
                    alt="Bright modern apartment interior"
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <figcaption className="flex items-center justify-between gap-4 p-5">
                  <div>
                    <p className="text-sm font-semibold">
                      Better experience for residents
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Clear monthly statements and fast maintenance resolution.
                    </p>
                  </div>
                  <Receipt className="h-4 w-4 shrink-0 text-muted-foreground" />
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* Role Overview */}
        <section id="roles" className="scroll-mt-16 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Role-Based Access
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                Tailored dashboards for every role
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Protected by row-level security so owners, caretakers, and
                tenants only see the tools and records assigned to them.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
              {ROLES.map(({ name, tagline, icon: Icon, points }) => (
                <div
                  key={name}
                  className="flex flex-col rounded-xl border border-border bg-card p-6 transition-shadow hover:shadow-md"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-foreground">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-semibold">{name}</h3>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">{tagline}</p>

                  <ul className="mt-5 space-y-2.5 border-t border-border pt-5 text-sm">
                    {points.map((point) => (
                      <li key={point} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-foreground/70" />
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

      {/* Minimal Footer */}
      <footer className="border-t border-border bg-muted/20">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 py-10 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <Link
              href="/"
              className="inline-flex items-center transition-opacity hover:opacity-85"
            >
              <BrandLogo height={24} />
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
          </div>
        </div>
      </footer>
    </div>
  );
}
