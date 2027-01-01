import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthenticatedPageBoundary } from "@/components/layout/authenticated-page-boundary";
import { getCalendarWindow, getTrainingCalendarHref, groupCalendarActivity, type CalendarActivity, type CalendarView } from "@/features/calendar/calendar-window";
import { loadWorkoutSchedule } from "@/features/workouts/schedule-data";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { addCalendarDays, getLocalDateForTimeZone, getStartOfLocalDateUtc } from "@/lib/dates/local-date";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const activityLabels = { food: "Logged nutrition", meal_plan: "Planned meal", workout: "Completed workout", measurement: "Body progress", schedule: "Training schedule" };
const activityColors = { food: "bg-electric", meal_plan: "border border-electric", workout: "bg-teal", measurement: "bg-amber", schedule: "bg-muted-foreground" };
const dateFormatter = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });
const monthFormatter = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });
const dateObject = (date: string) => new Date(`${date}T00:00:00.000Z`);
const calendarHref = (date: string, view: CalendarView) => `/calendar?date=${date}&view=${view}`;

type CalendarPageProps = {
  searchParams: Promise<{ date?: string | string[]; view?: string | string[] }>;
};

export default function CalendarPage(props: CalendarPageProps) {
  return (
    <AuthenticatedPageBoundary>
      <CalendarContent {...props} />
    </AuthenticatedPageBoundary>
  );
}

async function CalendarContent({ searchParams }: CalendarPageProps) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=%2Fcalendar");
  const supabase = await createSupabaseServerClient();
  const { data: profile, error } = await supabase.from("profiles").select("timezone,onboarding_completed_at").eq("id", user.id).maybeSingle();
  if (error) return <p className="mx-auto max-w-3xl p-6" role="alert">The calendar is temporarily unavailable.</p>;
  if (!profile?.onboarding_completed_at) redirect("/onboarding");

  const today = getLocalDateForTimeZone(new Date(), profile.timezone);
  const params = await searchParams;
  const view = params.view === "week" ? "week" : "month";
  const range = getCalendarWindow(typeof params.date === "string" ? params.date : undefined, today, view);
  const start = getStartOfLocalDateUtc(range.start, profile.timezone).toISOString();
  const end = getStartOfLocalDateUtc(range.end, profile.timezone).toISOString();
  const [food, workouts, measurements, schedule, mealPlans] = await Promise.all([
    supabase.from("food_logs").select("local_date").eq("user_id", user.id).gte("local_date", range.start).lt("local_date", range.end)
      .order("local_date").order("id").limit(1000),
    supabase.from("workouts").select("name,completed_at").eq("user_id", user.id).eq("status", "completed")
      .gte("completed_at", start).lt("completed_at", end).order("completed_at").order("id").limit(1000),
    supabase.from("body_measurements").select("measured_at,measurement_type").eq("user_id", user.id)
      .gte("measured_at", start).lt("measured_at", end).order("measured_at").order("id").limit(1000),
    loadWorkoutSchedule(supabase, user.id, range.start, addCalendarDays(range.end, -1), today),
    supabase.from("meal_plans").select("planned_date,meal_type,name").eq("user_id", user.id)
      .gte("planned_date", range.start).lt("planned_date", range.end).order("planned_date").order("id").limit(1000),
  ]);

  const activity: CalendarActivity[] = [
    ...Array.from(new Set(food.data?.map(({ local_date }) => local_date)), (date) => ({ date, kind: "food" as const, label: "Nutrition logged" })),
    ...mealPlans.data?.map((plan) => ({ date: plan.planned_date, kind: "meal_plan" as const, label: `${plan.name} · ${plan.meal_type}` })) ?? [],
    ...workouts.data?.flatMap(({ completed_at, name }) => completed_at ? [{
      date: getLocalDateForTimeZone(new Date(completed_at), profile.timezone), kind: "workout" as const, label: name,
    }] : []) ?? [],
    ...measurements.data?.map(({ measured_at, measurement_type }) => ({
      date: getLocalDateForTimeZone(new Date(measured_at), profile.timezone), kind: "measurement" as const,
      label: measurement_type === "weight" ? "Weight recorded" : "Body measurement recorded",
    })) ?? [],
    ...schedule.entries.map((entry) => ({
      date: entry.local_date, kind: "schedule" as const,
      label: entry.kind === "rest" ? "Rest day" : `${entry.routine_name ?? "Workout"} · ${entry.status}`,
    })),
  ];
  const activityByDate = groupCalendarActivity(activity);
  const selected = activityByDate.get(range.selected) ?? [];
  const partial = food.error || workouts.error || measurements.error || mealPlans.error || !schedule.available ||
    [food.data, workouts.data, measurements.data, mealPlans.data].some((rows) => rows?.length === 1000);
  const heading = view === "month" ? monthFormatter.format(dateObject(range.start))
    : `${dateFormatter.format(dateObject(range.start))} – ${dateFormatter.format(dateObject(addCalendarDays(range.end, -1)))}`;

  return (
    <div className="app-page-enter mx-auto max-w-5xl space-y-5 px-4 py-7 sm:px-7">
      <h1 className="text-3xl font-semibold tracking-tight">Fitness calendar</h1>
      <nav aria-label="Calendar view" className="flex flex-wrap gap-2">
        {(["week", "month"] as const).map((option) => (
          <Link key={option} href={calendarHref(range.selected, option)} aria-current={view === option ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-sm capitalize ${view === option ? "bg-muted font-semibold" : ""}`}>
            {option}
          </Link>
        ))}
        <Link href={calendarHref(today, view)} className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-sm">Today</Link>
      </nav>
      <section aria-labelledby="calendar-period" className="app-panel space-y-3 rounded-xl border border-border bg-card p-3 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {range.previous
            ? <Link href={calendarHref(range.previous, view)} className="inline-flex min-h-11 items-center px-2 text-sm underline-offset-4 hover:underline">Previous {view}</Link>
            : <button type="button" disabled className="inline-flex min-h-11 items-center px-2 text-sm text-muted-foreground disabled:cursor-not-allowed">Previous {view}</button>}
          <h2 id="calendar-period" className="text-base font-semibold">{heading}</h2>
          {range.next
            ? <Link href={calendarHref(range.next, view)} className="inline-flex min-h-11 items-center px-2 text-sm underline-offset-4 hover:underline">Next {view}</Link>
            : <button type="button" disabled className="inline-flex min-h-11 items-center px-2 text-sm text-muted-foreground disabled:cursor-not-allowed">Next {view}</button>}
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekdayLabels.map((day) => <span key={day} className="text-xs text-muted-foreground">{day}</span>)}
          {Array.from({ length: range.leadingDays }, (_, index) => <span key={index} aria-hidden="true" />)}
          {range.dates.map((date) => {
            const kinds = [...new Set(activityByDate.get(date)?.map(({ kind }) => kind))];
            const label = [dateFormatter.format(dateObject(date)), ...kinds.map((kind) => activityLabels[kind])].join(", ");
            return (
              <Link key={date} href={calendarHref(date, view)} aria-label={label}
                aria-current={date === range.selected ? "date" : undefined}
                className={`app-calendar-day flex min-h-11 flex-col items-center justify-center gap-1 rounded-lg border text-sm focus-visible:ring-2 focus-visible:ring-ring ${date === range.selected ? "border-primary bg-muted font-semibold" : "border-transparent hover:bg-muted"}`}>
                {Number(date.slice(-2))}
                <span aria-hidden="true" className="flex gap-0.5">
                  {kinds.map((kind) => <span key={kind} className={`size-1.5 rounded-full ${activityColors[kind]}`} />)}
                </span>
              </Link>
            );
          })}
        </div>
      </section>
      <section aria-labelledby="calendar-selected" className="space-y-3">
        <h2 id="calendar-selected" className="text-lg font-semibold">{dateFormatter.format(dateObject(range.selected))}</h2>
        {partial && <p role="status" className="text-sm text-muted-foreground">Some activity could not be loaded for this period.</p>}
        {!selected.length && !partial && <p className="text-sm text-muted-foreground">No activity recorded for this date.</p>}
        {selected.length > 0 && (
          <ul className="app-panel divide-y divide-border rounded-xl border border-border bg-card">
            {selected.map((entry, index) => (
              <li key={index} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm">
                <span>{entry.label}</span><span className="text-xs text-muted-foreground">{activityLabels[entry.kind]}</span>
              </li>
            ))}
          </ul>
        )}
        <nav aria-label="Related records" className="flex flex-wrap gap-4 text-sm">
          {range.selected <= today && <Link href={`/nutrition?date=${range.selected}`} className="inline-flex min-h-11 items-center underline">Nutrition for this date</Link>}
          <Link href={`/nutrition?planDate=${range.selected}#meal-planner`} className="inline-flex min-h-11 items-center underline">Meal plan for this date</Link>
          <Link href={getTrainingCalendarHref(range.selected, today)} className="inline-flex min-h-11 items-center underline">Training schedule</Link>
          <Link href="/progress" className="inline-flex min-h-11 items-center underline">Body progress</Link>
        </nav>
      </section>
    </div>
  );
}
