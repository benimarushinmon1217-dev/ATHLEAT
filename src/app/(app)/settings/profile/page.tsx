import Link from "next/link";
import { redirect } from "next/navigation";

import { ProfileLoadError } from "@/features/profile/components/profile-load-error";
import { ProfileWizard } from "@/features/profile/components/profile-wizard";
import { loadDailyTargetHistory, loadProfileWizardData } from "@/features/profile/data";
import { profileRecordsToFormValues } from "@/features/profile/defaults";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function EditProfilePage({ searchParams }: {
  searchParams: Promise<{ section?: string | string[] }>;
}) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=%2Fsettings%2Fprofile");

  const supabase = await createSupabaseServerClient();
  const [result, history, query] = await Promise.all([
    loadProfileWizardData(supabase, user.id),
    loadDailyTargetHistory(supabase, user.id),
    searchParams,
  ]);
  if (result.error) {
    return <ProfileLoadError message={result.error} />;
  }
  if (!result.data.profile?.onboarding_completed_at) {
    redirect("/onboarding");
  }
  const startAtTargets = query.section === "targets";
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
            <p className="mt-2 text-sm text-muted-foreground">No nutrition targets have been saved.</p>
          ) : (
            <>
              {history.data.length === 20 && <p className="mt-1 text-sm text-muted-foreground">Showing the latest 20 versions.</p>}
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
            </>
          )}
        </div>
      </section>
    </>
  );
}
