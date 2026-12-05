"use client";

import { Activity, BarChart3, CalendarDays, Dumbbell, LayoutDashboard, Settings, Utensils } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { LogoutButton } from "@/features/auth/components/logout-button";
import { NetworkStatus } from "./network-status";

const destinations = [
  { label: "Dashboard", shortLabel: "Home", icon: LayoutDashboard, href: "/" },
  { label: "Nutrition", shortLabel: "Food", icon: Utensils, href: "/nutrition" },
  { label: "Workouts", shortLabel: "Training", icon: Dumbbell, href: "/workouts" },
  { label: "Progress", shortLabel: "Progress", icon: BarChart3, href: "/progress" },
  { label: "Calendar", shortLabel: "Calendar", icon: CalendarDays, href: "/calendar" },
  { label: "Settings", shortLabel: "Settings", icon: Settings, href: "/settings" },
] as const;

function Brand() {
  return (
    <Link href="/" aria-label="ATHLEAT home" className="inline-flex items-center gap-3 rounded-lg focus-visible:ring-2 focus-visible:ring-ring">
      <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Activity aria-hidden="true" size={20} strokeWidth={2.4} />
      </span>
      <span className="text-base font-bold tracking-[0.1em]">ATHLEAT</span>
    </Link>
  );
}

function Navigation({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={mobile ? "Mobile navigation" : "Main navigation"}
      className={mobile
        ? "fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-border bg-card p-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] lg:hidden"
        : "mt-8 space-y-1"}
    >
      {destinations.map(({ label, shortLabel, icon: Icon, href }) => {
        const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={mobile
              ? `flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-md text-[10px] font-semibold focus-visible:ring-2 focus-visible:ring-ring ${active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted"}`
              : `flex min-h-11 items-center gap-3 rounded-lg border-l-2 px-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-sidebar-ring ${active ? "border-sidebar-primary bg-sidebar-accent text-sidebar-accent-foreground" : "border-transparent text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}`}
          >
            <Icon aria-hidden="true" size={18} />
            {mobile ? shortLabel : label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground lg:pl-60">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:p-3 focus:text-foreground">
        Skip to main content
      </a>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar px-4 py-6 text-sidebar-foreground lg:flex">
        <div className="px-2"><Brand /></div>
        <Navigation />
        <div className="mt-auto border-t border-sidebar-border pt-2">
          <LogoutButton />
        </div>
      </aside>

      <header className="border-b border-border bg-card px-4 pt-[env(safe-area-inset-top)] lg:hidden">
        <div className="flex min-h-14 items-center justify-between gap-2">
          <Brand />
          <LogoutButton compact />
        </div>
      </header>

      <Navigation mobile />

      <main id="main-content" tabIndex={-1} className="min-h-screen pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">
        <NetworkStatus />
        {children}
      </main>
    </div>
  );
}
