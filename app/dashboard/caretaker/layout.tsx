import { Suspense } from "react";
import { CaretakerSidebar } from "@/components/caretaker/caretaker-sidebar";
import { NotificationBell } from "@/components/notification-bell";

export default function CaretakerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Suspense fallback={<div className="w-64 border-r bg-background" />}>
        <CaretakerSidebar />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background px-4 sm:px-6">
          <div />
          <NotificationBell />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
        <footer className="border-t border-border px-4 py-5 text-center text-xs text-muted-foreground sm:px-6 lg:px-8">
          VaratiyaDesk &middot; Rental &amp; Property Management for Dhaka
        </footer>
      </div>
    </div>
  );
}
