import { z } from "zod";

const conversationMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(1600),
});

export const intelligenceRequestSchema = z
  .object({
    mode: z.enum([
      "chat",
      "weekly_report",
      "workout_recommendation",
      "nutrition_guidance",
    ]),
    dateRange: z.enum(["30d", "90d"]).optional(),
    message: z.string().trim().max(1600).optional(),
    history: z.array(conversationMessageSchema).max(8).default([]),
  })
  .strict()
  .superRefine((request, context) => {
    if (
      (request.mode === "chat" || request.mode === "nutrition_guidance") &&
      !request.message
    ) {
      context.addIssue({
        code: "custom",
        message: "Add a question before sending.",
        path: ["message"],
      });
    }
    if (
      request.mode === "workout_recommendation" &&
      request.message &&
      request.message.length < 3
    ) {
      context.addIssue({
        code: "custom",
        message: "Add a little more detail about your preferences.",
        path: ["message"],
      });
    }
  });

const textList = (maxItems: number, maxLength: number) =>
  z.array(z.string().trim().min(1).max(maxLength)).max(maxItems);

export const conversationReplySchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    summary: z.string().trim().min(1).max(1200),
    observation: z.string().trim().min(1).max(1200),
    interpretation: z.string().trim().min(1).max(1200),
    recommendation: z.string().trim().min(1).max(1200),
    limitations: textList(5, 400),
  })
  .strict();

export const weeklyReportSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    period: z.string().trim().min(1).max(100),
    overview: z.string().trim().min(1).max(1200),
    trainingReview: z.string().trim().min(1).max(1200),
    nutritionReview: z.string().trim().min(1).max(1200),
    bodyProgress: z.string().trim().min(1).max(1200),
    whatsGoingWell: textList(3, 400),
    couldImprove: textList(3, 400),
    focusNextWeek: textList(3, 400),
    actionPlan: textList(3, 400),
    limitations: textList(5, 400),
  })
  .strict();

export const workoutRecommendationSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    objective: z.string().trim().min(1).max(400),
    explanation: z.string().trim().min(1).max(1000),
    exercises: z
      .array(
        z
          .object({
            name: z.string().trim().min(1).max(120),
            sets: z.number().int().min(1).max(8),
            repGuidance: z.string().trim().min(1).max(80),
            intensity: z.string().trim().min(1).max(200),
            restSeconds: z.number().int().min(15).max(600),
            reason: z.string().trim().min(1).max(400),
            optionalLoadEstimateLb: z.number().finite().min(0).max(2000).nullable(),
          })
          .strict(),
      )
      .min(2)
      .max(8),
    limitations: textList(5, 400),
  })
  .strict();

export const intelligenceReplySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.enum(["chat", "nutrition_guidance"]),
    data: conversationReplySchema,
  }),
  z.object({
    mode: z.literal("weekly_report"),
    data: weeklyReportSchema,
    verifiedSummary: z.object({
      workoutsCompleted: z.number().int().nonnegative(),
      loggedNutritionDays: z.number().int().nonnegative(),
      periodDays: z.number().int().positive(),
      averageCalories: z.number().finite().nullable(),
      averageProteinG: z.number().finite().nullable(),
      checkIns: z.number().int().nonnegative(),
      latestWeight: z.string().nullable(),
    }),
  }),
  z.object({
    mode: z.literal("workout_recommendation"),
    data: workoutRecommendationSchema,
  }),
]);

export const intelligenceApiResponseSchema = z.object({
  error: z.string().optional(),
  reply: intelligenceReplySchema.optional(),
});

export type IntelligenceRequest = z.infer<typeof intelligenceRequestSchema>;
export type ConversationReply = z.infer<typeof conversationReplySchema>;
export type WeeklyReport = z.infer<typeof weeklyReportSchema>;
export type WorkoutRecommendation = z.infer<
  typeof workoutRecommendationSchema
>;
export type IntelligenceReply =
  | { mode: "chat" | "nutrition_guidance"; data: ConversationReply }
  | {
      mode: "weekly_report";
      data: WeeklyReport;
      verifiedSummary: {
        workoutsCompleted: number;
        loggedNutritionDays: number;
        periodDays: number;
        averageCalories: number | null;
        averageProteinG: number | null;
        checkIns: number;
        latestWeight: string | null;
      };
    }
  | { mode: "workout_recommendation"; data: WorkoutRecommendation };
