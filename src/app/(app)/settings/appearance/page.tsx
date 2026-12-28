import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { ThemeSwitcher } from "@/components/theme/theme-switcher";

export default function AppearanceSettingsPage() {
  return (
    <div className="app-page-enter mx-auto w-full max-w-5xl px-4 pb-12 pt-7 sm:px-7 sm:pt-10 lg:px-10 lg:pt-12">
      <Link
        href="/settings"
        className="inline-flex min-h-9 items-center gap-1 rounded-lg text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ChevronLeft aria-hidden="true" size={16} />
        Settings
      </Link>
      <header className="mb-7 mt-5">
        <p className="text-sm font-medium text-muted-foreground">Settings / Appearance</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
          Theme
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Choose the color system that feels right for your training. Your
          selection is applied immediately and saved on this device.
        </p>
      </header>

      <section
        aria-labelledby="theme-heading"
        className="app-panel rounded-2xl border border-border bg-card p-5 sm:p-7"
      >
        <div className="mb-5">
          <h2 id="theme-heading" className="text-lg font-semibold text-card-foreground">
            Theme
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Select one appearance for all ATHLEAT pages and features.
          </p>
        </div>
        <ThemeSwitcher />
      </section>
    </div>
  );
}
