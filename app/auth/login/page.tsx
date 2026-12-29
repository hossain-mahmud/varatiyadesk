import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { LoginForm } from "@/components/login-form";
import { ThemeSwitcher } from "@/components/theme-switcher";

const LOGIN_VISUAL_URL =
  "https://images.unsplash.com/photo-1632398461363-741a64493ab6?q=80&w=738&auto=format&fit=crop";

function LoginFormFallback() {
  return (
    <div className="space-y-4">
      <div className="h-7 w-40 animate-pulse rounded-md bg-muted" />
      <div className="h-10 w-full animate-pulse rounded-md bg-muted" />
      <div className="h-10 w-full animate-pulse rounded-md bg-muted" />
      <div className="h-10 w-full animate-pulse rounded-md bg-muted" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-svh bg-background text-foreground lg:grid lg:grid-cols-2">
      {/* Left / Main Panel */}
      <div className="flex min-h-svh flex-col px-6 py-6 sm:px-10 lg:px-14">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center transition-opacity hover:opacity-80"
          >
            <BrandLogo height={28} />
          </Link>
          <ThemeSwitcher />
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <Suspense fallback={<LoginFormFallback />}>
              <LoginForm />
            </Suspense>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>VaratiyaDesk &middot; Dhaka</span>
          <Link href="/" className="transition-colors hover:text-foreground">
            Back to home
          </Link>
        </div>
      </div>

      {/* Right Executive Visual Panel */}
      <div className="relative hidden overflow-hidden bg-muted lg:block">
        <Image
          src={LOGIN_VISUAL_URL}
          alt="Modern residential apartment architecture in Dhaka"
          fill
          priority
          sizes="50vw"
          className="object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/15"
        />

        <div className="absolute inset-x-0 bottom-0 p-10 xl:p-12">
          <div className="rounded-2xl border border-white/15 bg-black/45 p-6 text-white shadow-2xl backdrop-blur-md">
            <p className="text-xs font-medium uppercase tracking-wider text-white/75">
              Built for Dhaka Properties
            </p>
            <h2 className="mt-2 text-xl font-semibold leading-snug tracking-tight">
              Clarity for Owners, Caretakers, and Tenants—in one secure portal.
            </h2>
            <ul className="mt-4 space-y-2 text-sm text-white/85">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-white/90" />
                Unified monthly rent &amp; utility invoices (৳)
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-white/90" />
                Real-time collection tracking for caretakers
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-white/90" />
                Transparent maintenance &amp; complaint resolution
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
