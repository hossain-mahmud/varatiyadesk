"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type PlanValue =
  | "Basic - ৳499/mo"
  | "Standard - ৳999/mo"
  | "Pro - ৳1,999/mo";

interface PricingTier {
  id: string;
  name: string;
  subtitle: string;
  price: string;
  planValue: PlanValue;
  popular?: boolean;
  features: string[];
}

const PRICING_TIERS: PricingTier[] = [
  {
    id: "basic",
    name: "Basic",
    subtitle: "Single Building",
    price: "৳499",
    planValue: "Basic - ৳499/mo",
    features: [
      "Up to 1 Building (Max 8 Flats)",
      "1st Month Free Trial",
      "Automated Rent & Utility Invoices",
      "Tenant Portal",
      "Basic Notice Board",
    ],
  },
  {
    id: "standard",
    name: "Standard",
    subtitle: "Mid-Size Apartment",
    price: "৳999",
    planValue: "Standard - ৳999/mo",
    popular: true,
    features: [
      "Up to 3 Buildings (Max 25 Flats)",
      "1st Month Free Trial",
      "Caretaker Role Access",
      "Printable PDF Receipts",
      "Maintenance & Complaint Desk",
      "In-App Alerts",
    ],
  },
  {
    id: "pro",
    name: "Pro / Estate",
    subtitle: "Large Complex & Developers",
    price: "৳1,999",
    planValue: "Pro - ৳1,999/mo",
    features: [
      "Unlimited Buildings & Flats",
      "1st Month Free Trial",
      "Multi-Caretaker Management",
      "Advanced Financial & Arrears Reports",
      "Priority Phone Support",
    ],
  },
];

const SUPPORT_PHONE_DISPLAY = "01519-603222";
const SUPPORT_PHONE_TEL = "tel:+8801519603222";
const SUPPORT_WHATSAPP_BASE = "https://wa.me/8801519603222";

export function PricingAndContact() {
  const [selectedPlan, setSelectedPlan] =
    useState<PlanValue>("Standard - ৳999/mo");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSelectPlan = (planValue: PlanValue) => {
    setSelectedPlan(planValue);
    setSubmitted(false);
    const contactEl = document.getElementById("contact");
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitted(true);
  };

  const handleReset = () => {
    setFullName("");
    setPhone("");
    setLocation("");
    setMessage("");
    setSubmitted(false);
  };

  const whatsappText = encodeURIComponent(
    [
      "Hello VaratiyaDesk Team,",
      "I would like to activate the 1st Month Free Trial.",
      `Plan: ${selectedPlan}`,
      fullName ? `Name: ${fullName}` : "",
      phone ? `Phone: ${phone}` : "",
      location ? `Area in Dhaka: ${location}` : "",
      message ? `Details: ${message}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  );

  return (
    <>
      {/* Pricing Section */}
      <section
        id="pricing"
        className="scroll-mt-16 border-t border-border bg-muted/20 py-16 sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge
              variant="secondary"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
            >
              <Sparkles className="h-3.5 w-3.5" />
              1st Month Free Trial on Every Plan
            </Badge>
            <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
              Simple, transparent pricing in Bangladeshi Taka
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Choose the plan that fits your buildings today. Try VaratiyaDesk
              free for your first month—no hidden charges or setup friction.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {PRICING_TIERS.map((tier) => (
              <div
                key={tier.id}
                className={cn(
                  "relative flex flex-col rounded-2xl border bg-card p-6 transition-shadow hover:shadow-lg sm:p-7",
                  tier.popular
                    ? "border-primary shadow-md ring-1 ring-primary/15"
                    : "border-border",
                )}
              >
                {tier.popular && (
                  <div className="mb-3">
                    <Badge className="rounded-full px-3 py-0.5 text-xs font-medium">
                      Most Popular
                    </Badge>
                  </div>
                )}

                <div>
                  <h3 className="text-lg font-semibold tracking-tight">
                    {tier.name}
                  </h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {tier.subtitle}
                  </p>
                </div>

                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">
                    {tier.price}
                  </span>
                  <span className="text-sm text-muted-foreground">/ month</span>
                </div>

                <p className="mt-1.5 text-xs font-medium text-foreground/80">
                  1st Month Free Trial included
                </p>

                <ul className="mt-6 flex-1 space-y-3 border-t border-border pt-6 text-sm">
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-foreground/75" />
                      <span className="text-foreground/90">{feature}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-7">
                  <Button
                    type="button"
                    variant={tier.popular ? "default" : "outline"}
                    className="h-10 w-full"
                    onClick={() => handleSelectPlan(tier.planValue)}
                  >
                    Start 1st Month Free Trial
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact & Subscription Request Section */}
      <section
        id="contact"
        className="scroll-mt-16 border-t border-border py-16 sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Column: Direct Support & Onboarding Info */}
            <div className="flex flex-col justify-center space-y-6 lg:col-span-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Get Started With Us
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  Request your 1st Month Free Trial
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Because public self-signup is disabled for security, our team
                  activates every Owner account directly. Submit your details or
                  reach out on Phone / WhatsApp to get onboarded quickly.
                </p>
              </div>

              <div className="space-y-3">
                <a
                  href={SUPPORT_PHONE_TEL}
                  className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent/50"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-foreground">
                    <Phone className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Direct Phone Support
                    </p>
                    <p className="text-base font-semibold tabular-nums tracking-tight">
                      {SUPPORT_PHONE_DISPLAY}
                    </p>
                  </div>
                </a>

                <a
                  href={`${SUPPORT_WHATSAPP_BASE}?text=${encodeURIComponent("Hello VaratiyaDesk Team, I would like to learn more about the 1st Month Free Trial.")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent/50"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-foreground">
                    <MessageCircle className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      WhatsApp Onboarding
                    </p>
                    <p className="text-base font-semibold tabular-nums tracking-tight">
                      {SUPPORT_PHONE_DISPLAY}
                    </p>
                  </div>
                </a>

                <div className="flex items-center gap-4 rounded-xl border border-border bg-muted/40 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground">
                    <Clock className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Support Hours (Dhaka Time)
                    </p>
                    <p className="text-sm font-medium">
                      Sat &ndash; Thu &middot; 9:00 AM &ndash; 8:00 PM BST
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/30 p-3.5 text-xs leading-relaxed text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-foreground/75" />
                <p>
                  Once submitted, the VaratiyaDesk team activates your{" "}
                  <span className="font-medium text-foreground">
                    1st Month Free Trial
                  </span>{" "}
                  and provisions your Property Owner login credentials directly.
                </p>
              </div>
            </div>

            {/* Right Column: Interactive Subscription Request Form */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
                {submitted ? (
                  <div className="flex flex-col items-center py-8 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-muted text-foreground">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <h3 className="mt-4 text-xl font-semibold tracking-tight">
                      Request received!
                    </h3>
                    <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                      Thank you,{" "}
                      <span className="font-medium text-foreground">
                        {fullName || "there"}
                      </span>
                      . Your inquiry for the{" "}
                      <span className="font-medium text-foreground">
                        {selectedPlan}
                      </span>{" "}
                      plan is ready. For the fastest activation, send your
                      request straight to our team on WhatsApp or call{" "}
                      <span className="font-medium tabular-nums text-foreground">
                        {SUPPORT_PHONE_DISPLAY}
                      </span>
                      .
                    </p>

                    <div className="mt-6 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                      <Button asChild size="lg">
                        <a
                          href={`${SUPPORT_WHATSAPP_BASE}?text=${whatsappText}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <MessageCircle className="mr-2 h-4 w-4" />
                          Send via WhatsApp
                        </a>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        onClick={handleReset}
                      >
                        Submit Another Request
                      </Button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                      <h3 className="text-lg font-semibold tracking-tight">
                        Subscription &amp; Service Request
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Tell us about your property and our team will reach out
                        to set up your free trial.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="contact-name">Full Name</Label>
                        <Input
                          id="contact-name"
                          type="text"
                          placeholder="e.g. Rafiqul Islam"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="h-10"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="contact-phone">Phone Number</Label>
                        <Input
                          id="contact-phone"
                          type="tel"
                          placeholder="01XXXXXXXXX"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="h-10"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="contact-location">
                          Property Location (Area in Dhaka)
                        </Label>
                        <Input
                          id="contact-location"
                          type="text"
                          placeholder="e.g. Dhanmondi, Uttara, Mirpur"
                          required
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          className="h-10"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="contact-plan">Selected Plan</Label>
                        <select
                          id="contact-plan"
                          value={selectedPlan}
                          onChange={(e) =>
                            setSelectedPlan(e.target.value as PlanValue)
                          }
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        >
                          <option value="Basic - ৳499/mo">
                            Basic - ৳499/mo
                          </option>
                          <option value="Standard - ৳999/mo">
                            Standard - ৳999/mo
                          </option>
                          <option value="Pro - ৳1,999/mo">
                            Pro - ৳1,999/mo
                          </option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="contact-message">
                        Total Flats / Message
                      </Label>
                      <textarea
                        id="contact-message"
                        rows={4}
                        placeholder="e.g. 2 buildings with 14 flats total. Interested in starting our 1st month free trial."
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      />
                    </div>

                    <Button type="submit" size="lg" className="h-11 w-full">
                      <Send className="mr-2 h-4 w-4" />
                      Request 1st Month Free Trial
                    </Button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
