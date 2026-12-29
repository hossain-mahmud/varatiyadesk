import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { DemoCredentialsModal } from "@/components/auth/demo-credentials-modal";
import {
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardCheck,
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
import { BrandLogo } from "@/components/brand-logo";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { PricingAndContact } from "@/components/landing/pricing-and-contact";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1758448511578-ec292173b70c?q=80&w=880&auto=format&fit=crop";
const OWNER_ROLE_IMAGE = "/images/owner-caretaker-hero.jpg";
const CARETAKER_ROLE_IMAGE = "/images/maintenance-caretaker.jpg";
const TENANT_ROLE_IMAGE = "/images/tenant-family-dhaka.jpg";

const INTERIOR_SHOWCASE_IMAGE =
  "https://images.unsplash.com/photo-1758193431393-0aead94a6a1b?q=80&w=806&auto=format&fit=crop";
const LIFESTYLE_SHOWCASE_IMAGE = "/couple-living-room.jpg";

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
  return (
    <div className="h-8 w-24 shrink-0 animate-pulse rounded-md bg-muted" />
  );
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

const ROLES = [
  {
    name: "Property Owners",
    tagline: "Complete visibility across every building, unit, and taka.",
    icon: ShieldCheck,
    image: OWNER_ROLE_IMAGE,
    alt: "Dhaka building owner and caretaker reviewing rent and utility records on smartphone",
    points: [
      "Multi-building oversight with live occupancy tracking",
      "1-click monthly ৳ utility & rent invoice generation",
      "Real-time revenue collection and due monitoring",
    ],
  },
  {
    name: "Caretakers & Maintenance",
    tagline: "Focused tools for calm day-to-day building operations.",
    icon: KeyRound,
    image: CARETAKER_ROLE_IMAGE,
    alt: "Dhaka building caretaker logging electrical maintenance work on smartphone",
    points: [
      "Record monthly gas, water, and electricity meter readings",
      "Collect and log full or partial rent payments on site",
      "Track and resolve flat maintenance issues efficiently",
    ],
  },
  {
    name: "Tenants & Families",
    tagline: "Transparent bills, receipts, and faster support at home.",
    icon: Users,
    image: TENANT_ROLE_IMAGE,
    alt: "Family in a Dhaka apartment checking monthly rent receipt on smartphone",
    points: [
      "Transparent digital rent and utility receipts every month",
      "Complete payment history accessible anytime",
      "Instant complaint & maintenance ticket tracking",
    ],
  },
] as const;

const FEATURES = [
  {
    title: "Multi-Property Tracking",
    description:
      "Organize buildings, flats, and plots with live occupancy visibility from one clean dashboard.",
    icon: Building2,
  },
  {
    title: "Unified ৳ Utility Invoices",
    description:
      "Combine base rent with Gas, Water, Electricity, and Service charges into printable BDT receipts.",
    icon: Receipt,
  },
  {
    title: "Caretaker Collection",
    description:
      "Assign caretakers to buildings to log rent payments and update variable meter bills on site.",
    icon: ClipboardCheck,
  },
  {
    title: "Direct Tenant Provisioning",
    description:
      "Owners create tenant accounts directly with assigned credentials—no public self-registration friction.",
    icon: UserPlus,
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
      "Broadcast building notices and automated billing alerts via the in-app Notification Bell.",
    icon: Bell,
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
              className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex"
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
              <a
                href="#pricing"
                className="transition-colors hover:text-foreground"
              >
                Pricing
              </a>
              <a
                href="#contact"
                className="transition-colors hover:text-foreground"
              >
                Contact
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
        {/* Hero Section (2-Column Split) */}
        <section className="border-b border-border">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
            {/* Left Copy */}
            <div className="space-y-6 lg:col-span-6">
              <Badge
                variant="secondary"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                Smart Rental &amp; Property Management &bull; Dhaka
              </Badge>

              <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-5xl sm:leading-[1.1]">
                Manage Flats, Rent &amp; Utilities Without the Paperwork.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                A unified portal for Property Owners, Caretakers, and
                Tenants—automate monthly invoices, track utility bills, collect
                rent, and resolve maintenance requests effortlessly.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Suspense fallback={<HeroPrimaryCtaFallback />}>
                  <HeroPrimaryCta />
                </Suspense>
                <Button asChild variant="outline" size="lg" className="h-11 px-6">
                  <a href="#pricing">View Pricing</a>
                </Button>
              </div>

              <p className="text-xs text-muted-foreground">
                1st Month Free Trial available &middot; Accounts are provisioned
                directly by our onboarding team.
              </p>
            </div>

            {/* Right Authentic Dhaka Showcase + Floating Glassmorphic Badges */}
            <div className="relative lg:col-span-6">
              <div className="relative mx-auto max-w-lg lg:ml-auto lg:mr-0">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border bg-muted shadow-xl sm:aspect-[5/4]">
                  <Image
                    src={HERO_IMAGE}
                    alt="Modern residential apartment building exterior"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover object-top"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent"
                  />

                  {/* Top-left floating glassmorphic badge */}
                  <div className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/50 px-3 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur-md sm:left-4 sm:top-4">
                    <Receipt className="h-3.5 w-3.5 shrink-0 text-white/90" />
                    <span className="tabular-nums">Monthly Rent: ৳22,000</span>
                  </div>

                  {/* Bottom floating glassmorphic badges */}
                  <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 sm:inset-x-4 sm:bottom-4">
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/50 px-3 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur-md">
                      <Zap className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span className="tabular-nums">
                        DESCO Electric: ৳2,450
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-600/85 px-3 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-md">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Status: Paid</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Human-Centered Role Showcase */}
        <section
          id="roles"
          className="scroll-mt-16 border-b border-border py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Built for Every Role
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                Designed around the people inside every building
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Protected by role-based access so owners, caretakers, and
                families each get a focused, clutter-free workspace.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
              {ROLES.map(({ name, tagline, icon: Icon, image, alt, points }) => (
                <article
                  key={name}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-lg"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                    <Image
                      src={image}
                      alt={alt}
                      fill
                      sizes="(max-width: 1024px) 100vw, 33vw"
                      className="object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-foreground">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="text-base font-semibold tracking-tight">
                        {name}
                      </h3>
                    </div>

                    <p className="mt-3 text-sm text-muted-foreground">
                      {tagline}
                    </p>

                    <ul className="mt-5 space-y-2.5 border-t border-border pt-5 text-sm">
                      {points.map((point) => (
                        <li key={point} className="flex items-start gap-2.5">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-foreground/75" />
                          <span className="text-foreground/90">{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Core Features Grid + Interior Showcase */}
        <section id="features" className="scroll-mt-16 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Core Features
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                Everything needed for calm, transparent building operations
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Purpose-built workflows for Dhaka apartments—from monthly BDT
                billing to caretaker collections and maintenance tickets.
              </p>
            </div>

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
            </div>

            {/* Interior & Modern Living Showcase */}
            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
              <figure className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                  <Image
                    src={INTERIOR_SHOWCASE_IMAGE}
                    alt="Modern residential apartment interior showcase"
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <figcaption className="flex items-center justify-between gap-4 p-5">
                  <div>
                    <p className="text-sm font-semibold">
                      Clarity across every flat
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Unified base rent, Titas Gas, WASA, DESCO, and service
                      charges in BDT (৳).
                    </p>
                  </div>
                  <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                </figcaption>
              </figure>

              <figure className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                  <Image
                    src={LIFESTYLE_SHOWCASE_IMAGE}
                    alt="Happy couple relaxing in a bright modern apartment living room"
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <figcaption className="flex items-center justify-between gap-4 p-5">
                  <div>
                    <p className="text-sm font-semibold">
                      Peace of mind for residents
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Digital receipts, clear due dates, and responsive
                      maintenance updates.
                    </p>
                  </div>
                  <Receipt className="h-4 w-4 shrink-0 text-muted-foreground" />
                </figcaption>
              </figure>
            </div>
          </div>
        </section>
       <DemoCredentialsModal />
        {/* Pricing (#pricing) & Subscription Contact Form (#contact) */}
        <PricingAndContact />
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-border bg-muted/20">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 px-4 py-10 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <Link
              href="/"
              className="inline-flex items-center transition-opacity hover:opacity-85"
            >
              <BrandLogo height={24} />
            </Link>
            <p className="text-xs text-muted-foreground">
              Built for modern apartment living in Dhaka, Bangladesh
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
            <a
              href="#pricing"
              className="transition-colors hover:text-foreground"
            >
              Pricing
            </a>
            <a
              href="#contact"
              className="transition-colors hover:text-foreground"
            >
              Contact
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
