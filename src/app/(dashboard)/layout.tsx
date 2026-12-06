import { LifeOSProvider } from "@/lib/store/LifeOSProvider";
import { PomodoroProvider } from "@/lib/store/PomodoroProvider";
import { DashboardErrorBoundary } from "@/components/ui/DashboardErrorBoundary";
import { AppShell } from "@/components/layout/AppShell";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardErrorBoundary>
      <LifeOSProvider>
        <PomodoroProvider>
          <AppShell>{children}</AppShell>
        </PomodoroProvider>
      </LifeOSProvider>
    </DashboardErrorBoundary>
  );
}
