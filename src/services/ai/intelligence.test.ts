import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));
vi.mock("@/services/ai/intelligence-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/services/ai/intelligence-context")>();
  return {
    ...actual,
    loadIntelligenceContext: vi.fn(),
  };
});

import type { IntelligenceRequest } from "@/domain/intelligence/contracts";
import { createIntelligenceReply } from "@/services/ai/intelligence";
import { loadIntelligenceContext } from "@/services/ai/intelligence-context";
import type { Database } from "@/types/database";

const context = {
  profile: {
    ageYears: 30,
    heightCm: 175,
    preferredUnits: "metric" as const,
  },
  goal: null,
  period: {
    startDate: "2026-10-01",
    endDate: "2026-10-30",
    timeZone: "UTC",
  },
  currentRecordedWeight: null,
  analytics: {
    body: {
      checkIns: [],
      weightChange: null,
      waistChangeCm: null,
      bodyFatChangePercentagePoints: null,
      latestComparedWithPreviousCheckIn: null,
    },
    training: {
      completedWorkouts: 0,
      incompleteWorkoutRecords: 0,
      completedSets: 0,
      repetitions: 0,
      externalLoadVolume: 0,
      workoutsPerWeek: 0,
      mostFrequentExercises: [],
      exerciseProgression: [],
      personalRecords: [],
      checkInCount: 0,
      weeklyActivity: [],
    },
    nutrition: {
      loggedDays: 0,
      periodDays: 30,
      averageCaloriesOnCompleteLoggedDays: null,
      averageProteinGOnCompleteLoggedDays: null,
      averageCarbohydratesGOnCompleteLoggedDays: null,
      averageFatGOnCompleteLoggedDays: null,
      calorieTargetAdherencePercent: null,
      proteinTargetMetPercent: null,
      daysWithKnownCalorieTarget: 0,
      daysWithKnownProteinTarget: 0,
      mealTypeTotals: {},
      weeklyTrends: [],
    },
  },
  incompleteWorkoutRecords: 0,
  nutritionQuality: {
    foodLogCount: 0,
    estimatedOrConfidenceTaggedLogCount: 0,
    foodLogSources: {},
    frequentlyLoggedFoods: [],
  },
  exerciseOptions: [
    {
      name: "Push-up",
      equipment: "bodyweight",
      primaryMuscle: "chest",
      category: "bodyweight",
    },
    {
      name: "Goblet squat",
      equipment: "dumbbell",
      primaryMuscle: "quadriceps",
      category: "strength",
    },
  ],
};

function providerResponse(data: unknown, status = 200) {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content: JSON.stringify(data) } }],
    }),
    { status },
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.mocked(loadIntelligenceContext).mockReset();
});

describe("ATHLEAT Intelligence response generation", () => {
  it("aborts the in-flight provider request when its caller is cancelled", async () => {
    vi.stubEnv("OPENAI_API_KEY", "server-test-key");
    vi.mocked(loadIntelligenceContext).mockResolvedValue(context);
    const controller = new AbortController();
    let upstreamSignal: AbortSignal | undefined;
    let markStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => {
        upstreamSignal = init?.signal as AbortSignal;
        markStarted();
        return new Promise<Response>((_resolve, reject) => {
          if (upstreamSignal?.aborted) {
            reject(upstreamSignal.reason);
            return;
          }
          upstreamSignal?.addEventListener(
            "abort",
            () => reject(upstreamSignal?.reason),
            { once: true },
          );
        });
      }),
    );

    const pendingReply = createIntelligenceReply(
      {} as SupabaseClient<Database>,
      "user-1",
      { mode: "chat", message: "How is my training?", history: [] },
      controller.signal,
    );
    await started;
    controller.abort();

    await expect(pendingReply).rejects.toMatchObject({
      name: "OpenAiServiceError",
      status: 502,
    });
    expect(upstreamSignal?.aborted).toBe(true);
  });

  it("uses the supplied authenticated context and appends the measured period", async () => {
    vi.stubEnv("OPENAI_API_KEY", "server-test-key");
    vi.mocked(loadIntelligenceContext).mockResolvedValue(context);
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const request = JSON.parse(String(init?.body)) as {
        messages: Array<{ role: string; content: string }>;
      };
      expect(
        request.messages.some((message) =>
          message.content.includes("Structured ATHLEAT record data in JSON"),
        ),
      ).toBe(true);
      return providerResponse({
        title: "Protein pattern",
        summary: "There are no complete logs.",
        observation: "No nutrition logs are available.",
        interpretation: "There is not enough evidence to assess intake.",
        recommendation: "Log meals to establish a baseline.",
        limitations: ["No logged nutrition history."],
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const supabase = {} as SupabaseClient<Database>;

    const reply = await createIntelligenceReply(supabase, "user-1", {
      mode: "nutrition_guidance",
      message: "Am I meeting my protein target?",
      history: [],
    });

    expect(loadIntelligenceContext).toHaveBeenCalledWith(
      supabase,
      "user-1",
      "nutrition_guidance",
      undefined,
    );
    expect(reply.mode).toBe("nutrition_guidance");
    if (reply.mode !== "nutrition_guidance") throw new Error("Wrong response.");
    expect(reply.data.summary).toContain(
      "2026-10-01 through 2026-10-30 (UTC)",
    );
  });

  it("returns independently verified weekly counts alongside AI observations", async () => {
    vi.stubEnv("OPENAI_API_KEY", "server-test-key");
    vi.mocked(loadIntelligenceContext).mockResolvedValue({
      ...context,
      analytics: {
        ...context.analytics,
        training: { ...context.analytics.training, completedWorkouts: 2 },
        nutrition: {
          ...context.analytics.nutrition,
          loggedDays: 4,
          averageCaloriesOnCompleteLoggedDays: 1900,
          averageProteinGOnCompleteLoggedDays: 95,
        },
      },
      currentRecordedWeight: "75 kg",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        providerResponse({
          title: "Weekly report",
          period: "model period",
          overview: "A brief overview.",
          trainingReview: "Two completed workouts.",
          nutritionReview: "Four logged days.",
          bodyProgress: "No check-ins.",
          whatsGoingWell: ["Two sessions were recorded."],
          couldImprove: [],
          focusNextWeek: ["Continue a sustainable routine."],
          actionPlan: ["Choose convenient workout days."],
          limitations: ["Only saved activity is included."],
        }),
      ),
    );

    const reply = await createIntelligenceReply(
      {} as SupabaseClient<Database>,
      "user-1",
      { mode: "weekly_report", history: [] },
    );

    expect(reply.mode).toBe("weekly_report");
    if (reply.mode !== "weekly_report") throw new Error("Wrong response.");
    expect(reply.verifiedSummary).toEqual({
      workoutsCompleted: 2,
      loggedNutritionDays: 4,
      periodDays: 30,
      averageCalories: 1900,
      averageProteinG: 95,
      checkIns: 0,
      latestWeight: "75 kg",
    });
    expect(reply.data.period).toBe("2026-10-01 through 2026-10-30");
  });

  it("rejects recommendations outside the exercise library and fabricated loads", async () => {
    vi.stubEnv("OPENAI_API_KEY", "server-test-key");
    vi.mocked(loadIntelligenceContext).mockResolvedValue(context);
    const recommendation = {
      title: "Full body",
      objective: "Practice a balanced movement session.",
      explanation: "This uses exercises in the library.",
      exercises: ["Push-up", "Goblet squat"].map((name) => ({
        name,
        sets: 3,
        repGuidance: "8-12",
        intensity: "Finish with 2-3 comfortable reps in reserve.",
        restSeconds: 90,
        reason: "Available in the exercise library.",
        optionalLoadEstimateLb: null,
      })),
      limitations: ["Equipment availability was not confirmed."],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => providerResponse(recommendation)),
    );

    const reply = await createIntelligenceReply(
      {} as SupabaseClient<Database>,
      "user-1",
      {
        mode: "workout_recommendation",
        message: "I have bodyweight and dumbbells.",
        history: [],
      },
    );
    expect(reply.mode).toBe("workout_recommendation");

    await expect(
      createIntelligenceReply(
        {} as SupabaseClient<Database>,
        "user-1",
        {
          mode: "workout_recommendation",
          message: "I have no dumbbells or barbell; bodyweight only.",
          history: [],
        },
      ),
    ).rejects.toMatchObject({ name: "OpenAiServiceError", status: 502 });

    for (const message of [
      "Dumbbells aren't available; bodyweight only.",
      "A barbell is unavailable.",
      "Bands are not available.",
    ]) {
      await expect(
        createIntelligenceReply(
          {} as SupabaseClient<Database>,
          "user-1",
          { mode: "workout_recommendation", message, history: [] },
        ),
      ).rejects.toMatchObject({ name: "OpenAiServiceError", status: 502 });
    }

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        providerResponse({
          ...recommendation,
          exercises: recommendation.exercises.map((exercise) => ({
            ...exercise,
            optionalLoadEstimateLb: 150,
          })),
        }),
      ),
    );
    await expect(
      createIntelligenceReply(
        {} as SupabaseClient<Database>,
        "user-1",
        {
          mode: "workout_recommendation",
          message: "I have bodyweight and dumbbells. Make a workout.",
          history: [],
        } satisfies IntelligenceRequest,
      ),
    ).rejects.toMatchObject({ name: "OpenAiServiceError", status: 502 });
  });

  it("rejects provider output that fails the strict response schema", async () => {
    vi.stubEnv("OPENAI_API_KEY", "server-test-key");
    vi.mocked(loadIntelligenceContext).mockResolvedValue(context);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => providerResponse({ title: "Missing required fields" })),
    );

    await expect(
      createIntelligenceReply(
        {} as SupabaseClient<Database>,
        "user-1",
        { mode: "chat", message: "How is my training?", history: [] },
      ),
    ).rejects.toMatchObject({ status: 502 });
  });

  it.each([
    "My knee hurts; what workout should I do?",
    "I injured my shoulder. Suggest a workout.",
    "My ankle is swollen. Suggest a workout.",
  ])("blocks workout generation before loading data for %s", async (message) => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      createIntelligenceReply(
        {} as SupabaseClient<Database>,
        "user-1",
        {
          mode: "workout_recommendation",
          message,
          history: [],
        },
      ),
    ).rejects.toMatchObject({ status: 422 });
    expect(loadIntelligenceContext).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
