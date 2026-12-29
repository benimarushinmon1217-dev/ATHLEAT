import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthenticatedPageBoundary } from "@/components/layout/authenticated-page-boundary";
import { ProfileLoadError } from "@/features/profile/components/profile-load-error";
import { ProfileWizard } from "@/features/profile/components/profile-wizard";
import { loadDailyTargetHistory, loadProfileWizardData, parseTargetHistoryPage } from "@/features/profile/data";
import { profileRecordsToFormValues } from "@/features/profile/defaults";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type EditProfilePageProps = {
  searchParams: Promise<{ section?: string | string[]; historyPage?: string | string[] }>;
};

export default function EditProfilePage(props: EditProfilePageProps) {
  return (
    <AuthenticatedPageBoundary>
      <EditProfileContent {...props} />
    </AuthenticatedPageBoundary>
  );
}

async function EditProfileContent({ searchParams }: EditProfilePageProps) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=%2Fsettings%2Fprofile");

  const supabase = await createSupabaseServerClient();
  const query = await searchParams;
  const historyPage = parseTargetHistoryPage(query.historyPage);
  const [result, history] = await Promise.all([
    loadProfileWizardData(supabase, user.id),
    loadDailyTargetHistory(supabase, user.id, historyPage),
  ]);
  if (result.error) {
    return <ProfileLoadError message={result.error} />;
  }
  if (!result.data.profile?.onboarding_completed_at) {
    redirect("/onboarding");
  }
  const sections = Array.isArray(query.section)
    ? query.section
    : query.section
      ? [query.section]
      : [];
  const startAtTargets = sections.includes("targets");
  const historyHref = (page: number) => {
    const params = new URLSearchParams();
    sections.forEach((section) => params.append("section", section));
    if (page > 1) params.set("historyPage", String(page));
    const search = params.toString();
    return search ? "/settings/profile?" + search : "/settings/profile";
  };
  const formatDate = new Intl.DateTimeFormat("en", {
    dateStyle: "medium", timeStyle: "short", timeZone: result.data.profile.timezone,
  });

  return (
    <>
      <div className="mx-auto w-full max-w-3xl px-4 pt-6 sm:px-7">
        <Link
          href="/"
          className="rounded text-sm font-medium text-electric outline-none hover:underline focus-visible:ring-2 focus-visible:ring-electric"
        >
          ← Back to dashboard
        </Link>
      </div>
      <ProfileWizard
        key={startAtTargets ? "targets" : "profile"}
        initialValues={profileRecordsToFormValues({
          profile: result.data.profile,
          currentWeightKg: result.data.currentWeightKg,
          goal: result.data.activeGoal,
          targets: result.data.activeTargets,
        })}
        hasSavedProfile
        startAtTargets={startAtTargets}
        returnTo="/settings/profile"
      />
      <section className="mx-auto mb-8 w-full max-w-3xl px-4 sm:px-7" aria-labelledby="target-history-title">
        <div className="app-panel rounded-xl border border-border bg-card p-4 sm:p-5">
          <h2 id="target-history-title" className="text-lg font-semibold">Nutrition target history</h2>
          {history.error ? (
            <p role="status" className="mt-2 text-sm text-muted-foreground">Target history could not be loaded.</p>
          ) : !history.data.length ? (
            <p className="mt-2 text-sm text-muted-foreground">
              {historyPage > 1 ? "No target versions were found on this page." : "No nutrition targets have been saved."}
            </p>
          ) : (
            <ol className="mt-2 divide-y divide-border">
              {history.data.map((target) => (
                <li key={target.id} className="space-y-1 py-3 text-sm">
                  <div className="flex flex-wrap justify-between gap-1">
                    <p className="font-semibold">{target.calories.toLocaleString()} kcal/day</p>
                    <p className="text-muted-foreground">{target.effective_to === null ? "Active · " : ""}{target.source === "estimated" ? "Goal estimate" : "Manual"}</p>
                  </div>
                  <p>{target.protein_g} g protein · {target.carbohydrates_g} g carbohydrates · {target.fat_g} g fat</p>
                  <p className="text-xs text-muted-foreground">
                    <time dateTime={target.effective_from}>{formatDate.format(new Date(target.effective_from))}</time>
                    {target.effective_to && <> – <time dateTime={target.effective_to}>{formatDate.format(new Date(target.effective_to))}</time></>}
                  </p>
                </li>
              ))}
            </ol>
          )}
          {!history.error && (historyPage > 1 || history.hasMore) && (
            <nav aria-label="Nutrition target history pages" className="mt-4 flex items-center justify-between gap-3">
              {historyPage > 1 ? (
                <Link href={historyHref(historyPage - 1)} className="app-action-link inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring">
                  Previous
                </Link>
              ) : <span />}
              <span className="text-sm text-muted-foreground">Page {historyPage}</span>
              {history.hasMore ? (
                <Link href={historyHref(historyPage + 1)} className="app-action-link inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring">
                  Next
                </Link>
              ) : <span />}
            </nav>
          )}
        </div>
      </section>
    </>
  );
}
