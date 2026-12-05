import { describe, expect, it } from "vitest";

import {
  conversationReplySchema,
  intelligenceRequestSchema,
  workoutRecommendationSchema,
} from "@/domain/intelligence/contracts";

describe("ATHLEAT Intelligence request and response contracts", () => {
  it("rejects missing and overlong messages and bounds conversation history", () => {
    expect(
      intelligenceRequestSchema.safeParse({ mode: "chat" }).success,
    ).toBe(false);
    expect(
      intelligenceRequestSchema.safeParse({
        mode: "chat",
        message: "x".repeat(1601),
      }).success,
    ).toBe(false);
    expect(
      intelligenceRequestSchema.safeParse({
        mode: "chat",
        message: "How is my training?",
        history: Array.from({ length: 9 }, () => ({
          role: "user",
          content: "Question",
        })),
      }).success,
    ).toBe(false);
    expect(
      intelligenceRequestSchema.safeParse({
        mode: "weekly_report",
        extra: "unexpected",
      }).success,
    ).toBe(false);
  });

  it("rejects malformed AI replies and out-of-range workout prescriptions", () => {
    expect(
      conversationReplySchema.safeParse({
        title: "Progress",
        summary: "Summary",
        observation: "Fact",
        interpretation: "Context",
        recommendation: "Next step",
        limitations: ["Sparse logs"],
      }).success,
    ).toBe(true);
    expect(
      conversationReplySchema.safeParse({
        title: "Progress",
        summary: "Summary",
        observation: "Fact",
        interpretation: "Context",
        recommendation: "Next step",
        limitations: [],
        unsupported: true,
      }).success,
    ).toBe(false);
    expect(
      workoutRecommendationSchema.safeParse({
        title: "Plan",
        objective: "Strength",
        explanation: "Based on the saved exercise library.",
        exercises: [
          {
            name: "Bench press",
            sets: 9,
            repGuidance: "6-8",
            intensity: "Moderate",
            restSeconds: 120,
            reason: "Available in catalog",
            optionalLoadEstimateLb: null,
          },
          {
            name: "Row",
            sets: 3,
            repGuidance: "8-10",
            intensity: "Moderate",
            restSeconds: 90,
            reason: "Available in catalog",
            optionalLoadEstimateLb: null,
          },
        ],
        limitations: [],
      }).success,
    ).toBe(false);
  });
});
