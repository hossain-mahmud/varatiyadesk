"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserCheck, Wrench, Home, X } from "lucide-react";

interface DemoAccount {
  role: "Owner" | "Caretaker" | "Tenant";
  label: string;
  email: string;
  password: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: "Owner",
    label: "Flat Owner",
    email: "hossainmahmud.cse@gmail.com",
    password: "varatiyaowner@3",
  },
  {
    role: "Caretaker",
    label: "Caretaker",
    email: "rahimmia@gmail.com",
    password: "234567",
  },
  {
    role: "Tenant",
    label: "Tenant",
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
  const [open, setOpen] = useState(true);
  const router = useRouter();

  if (!open) return null;

  const handleLoginClick = (email: string, password: string) => {
    setOpen(false);
    if (onSelectAccount) {
      onSelectAccount(email, password);
    } else {
      router.push(
        `/login?email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}`
      );
    }
  };

  const getIcon = (role: DemoAccount["role"]) => {
    if (role === "Owner") return <Home className="h-3.5 w-3.5 text-primary" />;
    if (role === "Caretaker")
      return <Wrench className="h-3.5 w-3.5 text-amber-500" />;
    return <UserCheck className="h-3.5 w-3.5 text-emerald-500" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-border bg-background p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Cross Icon */}
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div>
            <h3 className="text-sm font-semibold tracking-tight">
              Demo Login Access
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Click Login to auto-fill credentials
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Compact Account Rows */}
        <div className="mt-3 space-y-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <div
              key={acc.role}
              className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  {getIcon(acc.role)}
                  <span className="text-xs font-semibold">{acc.label}</span>
                </div>
                <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                  {acc.email}
                </p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  Pass: <span className="text-foreground">{acc.password}</span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleLoginClick(acc.email, acc.password)}
                className="shrink-0 text-xs font-semibold text-primary underline-offset-4 hover:underline"
              >
                Login
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
