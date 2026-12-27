import { DashboardShell } from "@/components/dashboard-shell";

export default function CaretakerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <DashboardShell>{children}</DashboardShell>;
}
