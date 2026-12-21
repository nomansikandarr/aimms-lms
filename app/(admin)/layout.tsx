import { Suspense } from "react";
import { AppShell } from "@/components/layout/Sidebar";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <AppShell role="admin">{children}</AppShell>
    </Suspense>
  );
}
