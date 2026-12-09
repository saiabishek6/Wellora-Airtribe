import type { Metadata } from "next";
import { AppDataProvider } from "@/components/app/AppData";
import { AppShell } from "@/components/app/AppShell";

export const metadata: Metadata = { robots: { index: false } };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppDataProvider>
      <AppShell>{children}</AppShell>
    </AppDataProvider>
  );
}
