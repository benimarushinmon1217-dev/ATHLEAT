import Link from "next/link";
import { connection } from "next/server";
import { ChevronRight, Palette, UserRound } from "lucide-react";
import { AuthenticatedPageBoundary } from "@/components/layout/authenticated-page-boundary";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AccountDeletionPanel } from "@/features/account-deletion/panel";
import { isAccountDeletionPurgeConfigured } from "@/features/account-deletion/availability";
import { AccountDownloads } from "@/features/account/downloads";

type SettingsPageProps = {
  searchParams: Promise<{ "account-deletion"?: string | string[] }>;
};

export default function SettingsPage(props: SettingsPageProps) {
  return (
    <AuthenticatedPageBoundary>
      <SettingsContent {...props} />
    </AuthenticatedPageBoundary>
  );
}

async function SettingsContent({ searchParams }: SettingsPageProps) {
  await connection();
  const params = await searchParams;
  const rawNotice = params["account-deletion"];
  const notice = Array.isArray(rawNotice) ? null : rawNotice ?? null;
  let deletionRequest: { requested_at: string; delete_after: string } | null = null;
  let deletionLoadError = false;
  let recoveryWindowOpen = false;

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("account_deletion_requests")
      .select("requested_at,delete_after")
      .maybeSingle();
    deletionRequest = data;
    if (data) {
      // Request-bound time is required here because Next prerenders this route.
      // eslint-disable-next-line react-hooks/purity
      recoveryWindowOpen = Date.parse(data.delete_after) > Date.now();
    }
    deletionLoadError = Boolean(error);
  } catch {
    deletionLoadError = true;
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-12 pt-7 sm:px-7 sm:pt-10 lg:px-10 lg:pt-12">
      <header className="mb-7">
        <p className="text-sm font-medium text-muted-foreground">Personalize ATHLEAT</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
          Settings
        </h1>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/settings/appearance"
          className="group rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:border-primary/60 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-start justify-between gap-4">
            <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary">
              <Palette aria-hidden="true" size={21} />
            </span>
            <ChevronRight
              aria-hidden="true"
              size={19}
              className="text-muted-foreground transition group-hover:translate-x-1"
            />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-card-foreground">
            Appearance
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Choose ATHLEAT Blue, Health &amp; Wellness, or Dark Mode.
          </p>
        </Link>
        <Link
          href="/settings/profile"
          className="group rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:border-primary/60 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-start justify-between gap-4">
            <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary">
              <UserRound aria-hidden="true" size={21} />
            </span>
            <ChevronRight
              aria-hidden="true"
              size={19}
              className="text-muted-foreground transition group-hover:translate-x-1"
            />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-card-foreground">
            Profile &amp; goals
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Update your personal details, fitness goals, and nutrition targets.
          </p>
        </Link>
      </div>
      <Link href="/settings/profile?section=targets" className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-3 text-sm font-semibold hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
        Nutrition targets and history
      </Link>
      <Link href="/intelligence" className="mt-4 ms-2 inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-3 text-sm font-semibold hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
        Intelligence
      </Link>
      <AccountDownloads />
      <AccountDeletionPanel
        request={deletionRequest}
        purgeConfigured={isAccountDeletionPurgeConfigured()}
        recoveryWindowOpen={recoveryWindowOpen}
        notice={notice}
        loadError={deletionLoadError}
      />
    </div>
  );
}
