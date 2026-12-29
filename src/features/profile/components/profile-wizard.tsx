"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  estimateNutritionTargets,
  type ActivityLevel,
  type GoalType,
} from "@/domain/goals/nutrition-targets";
import { saveProfileAndGoals } from "@/features/profile/actions";
import type { ProfileFormValues } from "@/features/profile/form-types";
import { profileOnboardingSchema } from "@/features/profile/schemas";
import { MacroPercentages } from "./macro-percentages";
import {
  centimetersToHeight,
  heightToCentimeters,
  kilogramsToWeight,
  roundTo,
  weightToKilograms,
} from "@/lib/units/conversions";

const steps = [
  { title: "Personal information", description: "A few details to personalize your account." },
  { title: "Body measurements", description: "Choose your units and add a starting point." },
  { title: "Fitness objectives", description: "Set a direction that feels right for you." },
  { title: "Activity level", description: "Choose the description closest to your routine." },
  { title: "Nutrition targets", description: "Review and adjust your daily estimates." },
  { title: "Review", description: "Check your details before saving." },
] as const;

const activityOptions: {
  value: ActivityLevel;
  label: string;
  description: string;
}[] = [
  { value: "sedentary", label: "Sedentary", description: "Mostly sitting throughout the day." },
  { value: "lightly_active", label: "Lightly active", description: "Light movement or exercise 1–3 days a week." },
  { value: "moderately_active", label: "Moderately active", description: "Moderate exercise about 3–5 days a week." },
  { value: "very_active", label: "Very active", description: "Hard exercise or active work most days." },
  { value: "extremely_active", label: "Extremely active", description: "Very demanding training or physical work." },
];

const goalLabels: Record<GoalType, string> = {
  lose: "Lose weight",
  maintain: "Maintain weight",
  gain: "Gain weight",
};

const stepFields: (keyof ProfileFormValues)[][] = [
  ["displayName", "ageYears", "timezone"],
  ["preferredUnits", "height", "currentWeight"],
  ["goalType", "targetWeight", "pacePercentPerWeek"],
  ["activityLevel"],
  ["calories", "proteinG", "carbohydratesG", "fatG"],
  [
    "displayName",
    "ageYears",
    "timezone",
    "preferredUnits",
    "height",
    "currentWeight",
    "goalType",
    "targetWeight",
    "pacePercentPerWeek",
    "activityLevel",
    "calories",
    "proteinG",
    "carbohydratesG",
    "fatG",
  ],
];

function getDefaultValues(initialValues?: ProfileFormValues): ProfileFormValues {
  return (
    initialValues ?? {
      displayName: "",
      ageYears: "",
      timezone: "Asia/Manila",
      preferredUnits: "imperial",
      height: "",
      currentWeight: "",
      goalType: "maintain",
      targetWeight: "",
      pacePercentPerWeek: "0.5",
      activityLevel: "moderately_active",
      calories: "2000",
      proteinG: "100",
      carbohydratesG: "200",
      fatG: "67",
      targetSource: "estimated",
    }
  );
}

function fieldInputClass(error?: string) {
  return `h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-midnight outline-none transition placeholder:text-slate-400 focus:border-electric focus:ring-4 focus:ring-electric/10 ${
    error ? "border-destructive" : "border-border"
  }`;
}

function FieldError({ children }: { children?: string }) {
  return children ? (
    <p role="alert" className="mt-1.5 text-xs text-destructive">
      {children}
    </p>
  ) : null;
}

export function ProfileWizard({
  initialValues,
  hasSavedProfile = false,
  detectTimezone = false,
  startAtTargets = false,
  returnTo = "/",
}: {
  initialValues?: ProfileFormValues;
  hasSavedProfile?: boolean;
  detectTimezone?: boolean;
  startAtTargets?: boolean;
  returnTo?: "/" | "/settings/profile";
}) {
  const router = useRouter();
  const [step, setStep] = useState(startAtTargets ? 4 : 0);
  const [feedback, setFeedback] = useState("");
  const [isContinuing, setIsContinuing] = useState(false);
  const continueLock = useRef(false);
  const [isPending, startTransition] = useTransition();
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileOnboardingSchema, undefined, { raw: true }),
    defaultValues: getDefaultValues(initialValues),
    mode: "onTouched",
  });
  const watchedValues = useWatch({ control: form.control });
  const values: ProfileFormValues = {
    ...form.getValues(),
    ...watchedValues,
  };
  const unit = values.preferredUnits === "imperial" ? "imperial" : "metric";
  const weightUnit = unit === "metric" ? "kg" : "lb";
  const heightUnit = unit === "metric" ? "cm" : "in";

  useEffect(() => {
    if (!detectTimezone || hasSavedProfile) return;
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detected) {
      form.setValue("timezone", detected, { shouldDirty: false });
    }
  }, [detectTimezone, form, hasSavedProfile]);

  function getEstimate() {
    const parsed = profileOnboardingSchema.safeParse(form.getValues());
    if (!parsed.success) return null;

    return estimateNutritionTargets({
      ageYears: parsed.data.ageYears,
      heightCm: parsed.data.heightCm,
      currentWeightKg: parsed.data.currentWeightKg,
      activityLevel: parsed.data.activityLevel,
      goalType: parsed.data.goalType,
      goalPaceKgPerWeek: roundTo(parsed.data.goalPaceKgPerWeek, 3),
    });
  }

  function applyEstimate() {
    const suggestion = getEstimate();
    if (!suggestion) return;

    form.setValue("calories", String(suggestion.calories), { shouldDirty: true });
    form.setValue("proteinG", String(suggestion.proteinG), { shouldDirty: true });
    form.setValue("carbohydratesG", String(suggestion.carbohydratesG), {
      shouldDirty: true,
    });
    form.setValue("fatG", String(suggestion.fatG), { shouldDirty: true });
    form.setValue("targetSource", "estimated", { shouldDirty: true });
    form.clearErrors(["calories", "proteinG", "carbohydratesG", "fatG"]);
  }

  async function continueStep() {
    if (continueLock.current) return;
    continueLock.current = true;
    setIsContinuing(true);
    try {
      const valid = await form.trigger(stepFields[step], { shouldFocus: true });
      if (!valid) return;

      if (step === 3 && values.targetSource === "estimated") {
        applyEstimate();
      }
      setFeedback("");
      setStep((current) => Math.min(current + 1, steps.length - 1));
    } finally {
      continueLock.current = false;
      setIsContinuing(false);
    }
  }

  function changeMeasurementSystem(nextUnit: "metric" | "imperial") {
    if (nextUnit === unit) return;
    const current = form.getValues();
    const height = Number(current.height);
    const weight = Number(current.currentWeight);
    const targetWeight = Number(current.targetWeight);

    if (Number.isFinite(height) && height > 0) {
      const centimeters = heightToCentimeters(height, unit);
      form.setValue(
        "height",
        roundTo(centimetersToHeight(centimeters, nextUnit), 2).toString(),
        { shouldDirty: true },
      );
    }
    if (Number.isFinite(weight) && weight > 0) {
      const kilograms = weightToKilograms(weight, unit);
      form.setValue(
        "currentWeight",
        roundTo(
          kilogramsToWeight(kilograms, nextUnit),
          nextUnit === "metric" ? 3 : 2,
        ).toString(),
        { shouldDirty: true },
      );
    }
    if (Number.isFinite(targetWeight) && targetWeight > 0) {
      const kilograms = weightToKilograms(targetWeight, unit);
      form.setValue(
        "targetWeight",
        roundTo(
          kilogramsToWeight(kilograms, nextUnit),
          nextUnit === "metric" ? 3 : 2,
        ).toString(),
        { shouldDirty: true },
      );
    }
    form.setValue("preferredUnits", nextUnit, { shouldDirty: true });
  }

  async function onSubmit(formValues: ProfileFormValues) {
    setFeedback("");
    startTransition(async () => {
      const result = await saveProfileAndGoals(formValues);
      if (!result.ok) {
        setFeedback(result.error ?? "Your profile could not be saved.");
        return;
      }

      router.replace(returnTo);
      router.refresh();
    });
  }

  function displayWeight(value: string) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return "—";
    return `${numeric.toFixed(1)} ${weightUnit}`;
  }

  const suggestion = getEstimate();

  return (
    <div className="app-page-enter mx-auto w-full max-w-3xl px-4 py-7 sm:px-7 sm:py-10">
      <div className="mb-6">
        <p className="text-sm font-medium text-slate-600">
          {hasSavedProfile ? "Your profile" : "Getting started"}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-midnight sm:text-3xl">
          {hasSavedProfile ? "Edit profile & goals" : "Let’s make this yours"}
        </h1>
      </div>

      <section className="app-panel rounded-3xl border border-blue-100 bg-white p-5 sm:p-8">
        <div className="mb-7">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-electric">
              Step {step + 1} of {steps.length}
            </p>
            <p className="text-xs text-slate-500">
              {Math.round(((step + 1) / steps.length) * 100)}% complete
            </p>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-blue-50"
            role="progressbar"
            aria-label="Profile setup progress"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={step + 1}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-electric to-sky transition-[width]"
              style={{ width: `${((step + 1) / steps.length) * 100}%` }}
            />
          </div>
          <h2
            aria-live="polite"
            aria-atomic="true"
            className="mt-5 text-xl font-semibold text-midnight"
          >
            {steps[step].title}
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            {steps[step].description}
          </p>
        </div>

        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          aria-label="Profile and goals"
        >
          {feedback && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
            >
              {feedback}
            </div>
          )}

          {step === 0 && (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="displayName" className="mb-1.5 block text-sm font-medium text-midnight">
                  Display name
                </label>
                <input
                  id="displayName"
                  autoComplete="name"
                  {...form.register("displayName")}
                  className={fieldInputClass(form.formState.errors.displayName?.message)}
                  placeholder="What should we call you?"
                />
                <FieldError>{form.formState.errors.displayName?.message}</FieldError>
              </div>
              <div>
                <label htmlFor="ageYears" className="mb-1.5 block text-sm font-medium text-midnight">
                  Age
                </label>
                <input
                  id="ageYears"
                  inputMode="numeric"
                  {...form.register("ageYears")}
                  className={fieldInputClass(form.formState.errors.ageYears?.message)}
                  placeholder="18 or older"
                />
                <p className="mt-1.5 text-xs leading-5 text-slate-500">
                  We store your age, not your date of birth. Update it when it changes.
                </p>
                <FieldError>{form.formState.errors.ageYears?.message}</FieldError>
              </div>
              <div>
                <label htmlFor="timezone" className="mb-1.5 block text-sm font-medium text-midnight">
                  Timezone
                </label>
                <input
                  id="timezone"
                  autoComplete="off"
                  {...form.register("timezone")}
                  className={fieldInputClass(form.formState.errors.timezone?.message)}
                  placeholder="Detected from your device"
                />
                <FieldError>{form.formState.errors.timezone?.message}</FieldError>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label htmlFor="preferredUnits" className="mb-1.5 block text-sm font-medium text-midnight">
                  Measurement system
                </label>
                <select
                  id="preferredUnits"
                  value={unit}
                  onChange={(event) =>
                    changeMeasurementSystem(event.target.value as "metric" | "imperial")
                  }
                  className={fieldInputClass()}
                >
                  <option value="metric">Metric (kg, cm)</option>
                  <option value="imperial">Imperial (lb, in)</option>
                </select>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="height" className="mb-1.5 block text-sm font-medium text-midnight">
                    Height <span className="text-slate-500">({heightUnit})</span>
                  </label>
                  <input
                    id="height"
                    inputMode="decimal"
                    {...form.register("height")}
                    className={fieldInputClass(form.formState.errors.height?.message)}
                    placeholder={unit === "metric" ? "e.g. 170" : "e.g. 67"}
                  />
                  <FieldError>{form.formState.errors.height?.message}</FieldError>
                </div>
                <div>
                  <label htmlFor="currentWeight" className="mb-1.5 block text-sm font-medium text-midnight">
                    Current weight <span className="text-slate-500">({weightUnit})</span>
                  </label>
                  <input
                    id="currentWeight"
                    inputMode="decimal"
                    {...form.register("currentWeight", {
                      onChange: () => {
                        if (form.getValues("goalType") === "maintain") {
                          form.setValue(
                            "targetWeight",
                            form.getValues("currentWeight"),
                          );
                        }
                      },
                    })}
                    className={fieldInputClass(form.formState.errors.currentWeight?.message)}
                    placeholder={unit === "metric" ? "e.g. 70" : "e.g. 154"}
                  />
                  <FieldError>{form.formState.errors.currentWeight?.message}</FieldError>
                </div>
              </div>
              <p className="rounded-xl bg-cloud px-3.5 py-3 text-xs leading-5 text-slate-600">
                Your weight is stored in kilograms for consistent history and converted for display using your selected units.
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <fieldset>
                <legend className="mb-3 text-sm font-medium text-midnight">
                  What are you working toward?
                </legend>
                <div className="grid gap-3 sm:grid-cols-3">
                  {(["lose", "maintain", "gain"] as const).map((goal) => (
                    <label
                      key={goal}
                      className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-sm font-medium transition ${
                        values.goalType === goal
                          ? "border-electric bg-ice/50 text-deep-ocean ring-2 ring-electric/10"
                          : "border-border text-slate-700 hover:border-blue-200"
                      }`}
                    >
                      <input
                        type="radio"
                        value={goal}
                        className="accent-electric"
                        {...form.register("goalType", {
                          onChange: (event) => {
                            if (event.target.value === "maintain") {
                              form.setValue(
                                "targetWeight",
                                form.getValues("currentWeight"),
                              );
                            }
                          },
                        })}
                      />
                      {goalLabels[goal]}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="targetWeight" className="mb-1.5 block text-sm font-medium text-midnight">
                    Target weight <span className="text-slate-500">({weightUnit})</span>
                  </label>
                  <input
                    id="targetWeight"
                    inputMode="decimal"
                    {...form.register("targetWeight")}
                    className={fieldInputClass(form.formState.errors.targetWeight?.message)}
                    placeholder="Your goal weight"
                  />
                  <FieldError>{form.formState.errors.targetWeight?.message}</FieldError>
                </div>
                {values.goalType !== "maintain" && (
                  <div>
                    <label htmlFor="pacePercentPerWeek" className="mb-1.5 block text-sm font-medium text-midnight">
                      Goal pace
                    </label>
                    <select
                      id="pacePercentPerWeek"
                      {...form.register("pacePercentPerWeek")}
                      className={fieldInputClass(form.formState.errors.pacePercentPerWeek?.message)}
                    >
                      <option value="0.25">Gradual · 0.25% of body weight / week</option>
                      <option value="0.5">Steady · 0.5% of body weight / week</option>
                      <option value="0.7">Faster · 0.7% of body weight / week</option>
                    </select>
                    <FieldError>{form.formState.errors.pacePercentPerWeek?.message}</FieldError>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <fieldset>
              <legend className="mb-3 text-sm font-medium text-midnight">
                How active are you on a typical week?
              </legend>
              <div className="space-y-2.5">
                {activityOptions.map((option) => (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition ${
                      values.activityLevel === option.value
                        ? "border-electric bg-ice/50 ring-2 ring-electric/10"
                        : "border-border hover:border-blue-200"
                    }`}
                  >
                    <input
                      type="radio"
                      value={option.value}
                      className="mt-1 accent-electric"
                      {...form.register("activityLevel")}
                    />
                    <span>
                      <span className="block text-sm font-medium text-midnight">
                        {option.label}
                      </span>
                      <span className="mt-0.5 block text-xs leading-5 text-slate-600">
                        {option.description}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-cloud p-4">
                <Sparkles aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-electric" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-midnight">
                    {values.targetSource === "estimated"
                      ? "Deterministic estimate"
                      : "Your adjusted targets"}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    Estimates use a sex-neutral average Mifflin–St Jeor formula, your selected activity factor, and goal pace. They are estimates, not medical advice.
                  </p>
                  {suggestion && (
                    <p className="mt-2 text-xs font-medium text-deep-ocean">
                      Estimated maintenance: {suggestion.estimatedMaintenanceCalories.toLocaleString()} kcal/day
                    </p>
                  )}
                  {values.targetSource === "manual" && (
                    <button
                      type="button"
                      onClick={applyEstimate}
                      className="mt-2 rounded text-xs font-semibold text-electric outline-none hover:underline focus-visible:ring-2 focus-visible:ring-electric"
                    >
                      Use the estimate again
                    </button>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {(
                  [
                    ["calories", "Calories", "kcal", 1000, 10000],
                    ["proteinG", "Protein", "g", 0, 500],
                    ["carbohydratesG", "Carbohydrates", "g", 0, 1000],
                    ["fatG", "Fat", "g", 0, 500],
                  ] as const
                ).map(([name, label, unitLabel, min, max]) => {
                  const registration = form.register(name);
                  const error = form.formState.errors[name]?.message;
                  return (
                    <div key={name}>
                      <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-midnight">
                        {label} <span className="text-slate-500">({unitLabel})</span>
                      </label>
                      <input
                        id={name}
                        inputMode="numeric"
                        {...registration}
                        min={min}
                        max={max}
                        onChange={(event) => {
                          void registration.onChange(event);
                          form.setValue("targetSource", "manual", {
                            shouldDirty: true,
                          });
                        }}
                        className={fieldInputClass(error)}
                      />
                      <FieldError>{error}</FieldError>
                    </div>
                  );
                })}
              </div>
              <MacroPercentages
                calories={Number(values.calories)}
                current={{
                  proteinG: Number(values.proteinG),
                  carbohydratesG: Number(values.carbohydratesG),
                  fatG: Number(values.fatG),
                }}
                onApply={({ proteinG, carbohydratesG, fatG }) => {
                  form.setValue("proteinG", String(proteinG), { shouldDirty: true });
                  form.setValue("carbohydratesG", String(carbohydratesG), { shouldDirty: true });
                  form.setValue("fatG", String(fatG), { shouldDirty: true });
                  form.setValue("targetSource", "manual", { shouldDirty: true });
                  form.clearErrors(["proteinG", "carbohydratesG", "fatG"]);
                }}
              />
              {values.calories && values.proteinG && values.carbohydratesG && values.fatG && (
                <p className="text-xs leading-5 text-slate-600">
                  Macro energy:{" "}
                  {(
                    4 * Number(values.proteinG) +
                    4 * Number(values.carbohydratesG) +
                    9 * Number(values.fatG)
                  ).toLocaleString()}{" "}
                  kcal. Rounded macro targets and food-label calories can differ because labels
                  account for fiber and other energy-contributing nutrients.
                </p>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              <dl className="grid gap-3 sm:grid-cols-2">
                <ReviewItem label="Name" value={values.displayName || "—"} />
                <ReviewItem label="Age" value={values.ageYears ? `${values.ageYears} years` : "—"} />
                <ReviewItem label="Timezone" value={values.timezone || "—"} />
                <ReviewItem
                  label="Height"
                  value={
                    values.height
                      ? `${values.height} ${heightUnit}`
                      : "—"
                  }
                />
                <ReviewItem label="Current weight" value={displayWeight(values.currentWeight)} />
                <ReviewItem label="Goal" value={goalLabels[values.goalType]} />
                <ReviewItem label="Target weight" value={displayWeight(values.targetWeight)} />
                <ReviewItem label="Activity" value={activityOptions.find((item) => item.value === values.activityLevel)?.label ?? "—"} />
              </dl>
              <div className="rounded-2xl border border-blue-100 bg-cloud p-4">
                <p className="text-sm font-semibold text-midnight">
                  Proposed daily targets · {values.targetSource === "manual" ? "Adjusted by you" : "Estimated"}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <TargetSummary label="Calories" value={`${values.calories || "—"} kcal`} />
                  <TargetSummary label="Protein" value={`${values.proteinG || "—"} g`} />
                  <TargetSummary label="Carbs" value={`${values.carbohydratesG || "—"} g`} />
                  <TargetSummary label="Fat" value={`${values.fatG || "—"} g`} />
                </div>
                <p className="mt-3 text-xs leading-5 text-slate-600">
                  Nutrition estimates are for planning only, not medical advice. You can revise your profile and targets later.
                </p>
                <p className="mt-2 text-xs leading-5 text-slate-600">
                  These changes become active after you confirm and save. Until then, your dashboard continues to show your latest saved targets.
                </p>
              </div>
            </div>
          )}

          <div className="mt-8 flex items-center justify-between gap-3 border-t border-blue-50 pt-5">
            <button
              type="button"
              disabled={
                step === 0 ||
                isContinuing ||
                isPending ||
                form.formState.isSubmitting
              }
              onClick={() => {
                setFeedback("");
                setStep((current) => Math.max(0, current - 1));
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-slate-700 outline-none hover:bg-cloud focus-visible:ring-2 focus-visible:ring-electric disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeft aria-hidden="true" size={17} />
              Back
            </button>

            {step < steps.length - 1 ? (
              <button
                type="button"
                onClick={continueStep}
                disabled={isContinuing || isPending || form.formState.isSubmitting}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-electric px-5 text-sm font-semibold text-white shadow-md shadow-electric/15 outline-none transition hover:bg-blue-600 focus-visible:ring-4 focus-visible:ring-electric/25 disabled:cursor-wait disabled:opacity-70"
              >
                {isContinuing ? "Checking…" : "Continue"}
                <ArrowRight aria-hidden="true" size={17} />
              </button>
            ) : (
              <button
                type="submit"
                disabled={isPending || form.formState.isSubmitting}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-electric px-5 text-sm font-semibold text-white shadow-md shadow-electric/15 outline-none transition hover:bg-blue-600 focus-visible:ring-4 focus-visible:ring-electric/25 disabled:cursor-wait disabled:opacity-70"
              >
                {isPending || form.formState.isSubmitting ? (
                  "Saving…"
                ) : (
                  <>
                    <Check aria-hidden="true" size={17} />
                    Confirm and save
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </section>

      <p className="mt-5 text-center text-xs text-slate-500">
        Your information is private to your ATHLEAT account.
      </p>
    </div>
  );
}

function ReviewItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-blue-50 bg-white p-3.5">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-midnight">{value}</dd>
    </div>
  );
}

function TargetSummary({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-0.5 font-semibold text-deep-ocean">{value}</p>
    </div>
  );
}
