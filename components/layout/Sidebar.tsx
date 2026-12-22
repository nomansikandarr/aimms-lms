"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  ClipboardList,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Library,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { DEMO_MODE, homeFor, useAuth } from "@/lib/auth-context";
import { useI18n, type TKey } from "@/lib/i18n";
import { resetDemoData } from "@/lib/api";
import type { Role } from "@/lib/types";
import { cn, initials } from "@/lib/utils";
import { Logo } from "../Logo";
import { Dialog, Skeleton } from "../ui";
import { ChangePasswordForm } from "../ChangePasswordForm";

interface NavItem {
  href: string;
  label: TKey;
  icon: LucideIcon;
  exact?: boolean;
}

const NAV: Record<Role, NavItem[]> = {
  student: [
    { href: "/dashboard", label: "nav.dashboard", icon: LayoutDashboard },
    { href: "/courses", label: "nav.myCourses", icon: BookOpen },
    { href: "/certificates", label: "nav.certificates", icon: Award },
    { href: "/verify", label: "nav.verify", icon: ShieldCheck },
  ],
  admin: [
    { href: "/admin", label: "nav.adminDashboard", icon: LayoutDashboard, exact: true },
    { href: "/admin/courses", label: "nav.courses", icon: Library },
    { href: "/admin/students", label: "nav.students", icon: Users },
    { href: "/admin/enrollments", label: "nav.enrollments", icon: ClipboardList },
    { href: "/admin/certificates", label: "nav.certificates", icon: GraduationCap },
  ],
};

function useActive() {
  const path = usePathname();
  return (item: NavItem) =>
    item.exact ? path === item.href : path === item.href || path.startsWith(item.href + "/") ||
      (item.href === "/courses" && path.startsWith("/learn")) ||
      (item.href === "/courses" && path.startsWith("/quiz"));
}

function RoleSwitcher() {
  const { user, loginAs } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  if (!DEMO_MODE || !user) return null;
  return (
    <div className="flex items-center gap-1 rounded-lg border border-dashed border-gold-500/70 bg-gold-50 p-0.5 text-xs">
      <span className="hidden px-1.5 font-medium text-gold-700 lg:inline">{t("nav.devRole")}</span>
      {(["student", "admin"] as Role[]).map((r) => (
        <button
          key={r}
          onClick={async () => {
            if (r === user.role) return;
            const u = await loginAs(r);
            router.push(homeFor(u.role));
          }}
          aria-pressed={user.role === r}
          className={cn(
            "rounded-md px-2 py-1 font-medium capitalize",
            user.role === r ? "bg-brand-800 text-white" : "text-brand-800 hover:bg-white",
          )}
        >
          {r}
        </button>
      ))}
      <button
        onClick={() =>
          resetDemoData().then(
            () => toast.success(t("nav.resetDemo")),
            () => toast.error(t("common.error")),
          )
        }
        className="rounded-md p-1 text-gold-700 hover:bg-white"
        title={t("nav.resetDemo")}
        aria-label={t("nav.resetDemo")}
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function AppShell({ role, children }: { role: Role; children: React.ReactNode }) {
  const { user, ready, logout } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const isActive = useActive();
  const items = NAV[role];
  const [pwOpen, setPwOpen] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace("/login");
    else if (user.role !== role) router.replace(homeFor(user.role));
  }, [ready, user, role, router]);

  if (!ready || !user || user.role !== role) {
    return (
      <div className="grid min-h-dvh place-items-center" aria-busy="true">
        <div className="w-48 space-y-3">
          <Skeleton className="mx-auto h-10 w-10 rounded-full" />
          <Skeleton className="h-3 w-full" />
        </div>
      </div>
    );
  }

  const pwLabel = user.hasPassword === false ? "pw.set" : "pw.change";

  const signOut = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <div className="min-h-dvh lg:ps-64 print:ps-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-white focus:px-3 focus:py-2">
        {t("nav.skip")}
      </a>

      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 start-0 z-30 hidden w-64 flex-col bg-brand-800 text-brand-50 lg:flex">
        <div className="border-b border-white/10 px-5 py-5">
          <Logo light />
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main">
          {items.map((it) => {
            const active = isActive(it);
            return (
              <Link
                key={it.href}
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-white/10 text-white" : "text-brand-100/80 hover:bg-white/5 hover:text-white",
                )}
              >
                {active && <span className="absolute inset-y-2 start-0 w-1 rounded-full bg-gold-500" aria-hidden />}
                <it.icon className={cn("h-[18px] w-[18px]", active && "text-gold-400")} aria-hidden />
                {t(it.label)}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold-500 text-sm font-semibold text-brand-950">
              {initials(user.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{user.name}</p>
              <p className="truncate text-xs text-brand-100/70">{user.email}</p>
            </div>
            <button onClick={() => setPwOpen(true)} className="rounded-md p-1.5 text-brand-100/80 hover:bg-white/10 hover:text-white" aria-label={t(pwLabel)} title={t(pwLabel)}>
              <KeyRound className="h-4 w-4" />
            </button>
            <button onClick={signOut} className="rounded-md p-1.5 text-brand-100/80 hover:bg-white/10 hover:text-white" aria-label={t("nav.logout")} title={t("nav.logout")}>
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <p className="px-2 pt-2 text-[10px] leading-snug text-brand-100/50">{t("brand.full")}</p>
        </div>
      </aside>

      {/* Top bar (all sizes) */}
      <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-line bg-paper/90 px-4 backdrop-blur sm:px-6">
        <div className="lg:hidden">
          <Logo compact />
        </div>
        <div className="hidden lg:block" />
        <div className="flex items-center gap-2">
          <RoleSwitcher />
          <button onClick={() => setPwOpen(true)} className="rounded-lg p-2 text-brand-800 hover:bg-brand-50 lg:hidden" aria-label={t(pwLabel)}>
            <KeyRound className="h-4 w-4" />
          </button>
          <button onClick={signOut} className="rounded-lg p-2 text-brand-800 hover:bg-brand-50 lg:hidden" aria-label={t("nav.logout")}>
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12 print:max-w-none print:p-0">
        {children}
      </main>

      {/* Mobile bottom nav */}
      <nav
        aria-label="Main"
        className="no-print fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((it) => {
          const active = isActive(it);
          return (
            <Link
              key={it.href}
              href={it.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-0.5 px-1 pb-2 pt-2.5 text-[11px] font-medium",
                active ? "text-brand-800" : "text-muted",
              )}
            >
              <span className={cn("grid h-7 w-12 place-items-center rounded-full", active && "bg-brand-50")}>
                <it.icon className="h-5 w-5" aria-hidden />
              </span>
              <span className="w-full truncate text-center">{t(it.label)}</span>
            </Link>
          );
        })}
      </nav>

      <Dialog open={pwOpen} onClose={() => setPwOpen(false)} title={t(pwLabel)} description={user.email}>
        {pwOpen && <ChangePasswordForm onDone={() => setPwOpen(false)} />}
      </Dialog>
    </div>
  );
}
