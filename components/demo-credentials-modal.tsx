"use client";

import { useState } from "react";
import { KeyRound, UserCheck, Wrench, Home, Copy, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface DemoAccount {
  role: "Owner" | "Caretaker" | "Tenant";
  label: string;
  email: string;
  password: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: "Owner",
    label: "Flat Owner Login",
    email: "hossainmahmud.cse@gmail.com",
    password: "varatiyaowner@3",
  },
  {
    role: "Caretaker",
    label: "Caretaker Login",
    email: "rahimmia@gmail.com",
    password: "234567",
  },
  {
    role: "Tenant",
    label: "Tenant Login",
    email: "kamal.demo@gmail.com",
    password: "123456",
  },
];

interface DemoCredentialsModalProps {
  onSelectAccount?: (email: string, password: string) => void;
}

export function DemoCredentialsModal({
  onSelectAccount,
}: DemoCredentialsModalProps) {
  const [open, setOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedEmail(id);
    setTimeout(() => setCopiedEmail(null), 1500);
  };

  const getIcon = (role: DemoAccount["role"]) => {
    if (role === "Owner") return <Home className="h-4 w-4 text-primary" />;
    if (role === "Caretaker") return <Wrench className="h-4 w-4 text-amber-500" />;
    return <UserCheck className="h-4 w-4 text-emerald-500" />;
  };

  return (
    <>
      {/* Trigger Button (Compact Pill on Login Page) */}
      <div className="mt-4 flex justify-center">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          className="gap-2 rounded-full border-dashed text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <KeyRound className="h-3.5 w-3.5 text-primary" />
          Demo Credentials (For Review / Sir)
        </Button>
      </div>

      {/* Compact Modal Overlay */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-background p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-base font-semibold tracking-tight">
                  Demo Login Credentials
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Click &ldquo;Auto-Fill&rdquo; on any role to test the dashboard instantly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Accounts List */}
            <div className="mt-4 space-y-2.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <div
                  key={acc.role}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-3 transition-colors hover:bg-muted/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {getIcon(acc.role)}
                      <span className="text-xs font-semibold">{acc.label}</span>
                    </div>
                    <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
                      {acc.email}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      Pass: <span className="text-foreground">{acc.password}</span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title="Copy email & password"
                      onClick={() =>
                        handleCopy(`${acc.email}\n${acc.password}`, acc.role)
                      }
                    >
                      {copiedEmail === acc.role ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>

                    {onSelectAccount && (
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => {
                          onSelectAccount(acc.email, acc.password);
                          setOpen(false);
                        }}
                      >
                        Auto-Fill
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="mt-4 flex justify-end">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setOpen(false)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
