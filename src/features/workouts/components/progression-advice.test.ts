import { describe, expect, it } from "vitest";

import { getProgressionAdviceMessage } from "@/features/workouts/components/progression-advice";

const validAdvice = {
  strategy: "double" as const,
  pain: "absent" as const,
  validTarget: true,
  historyIncomplete: false,
  result: "consider_load" as const,
};

describe("progression advice messages", () => {
  it("keeps the pain safety message above missing history", () => {
    expect(getProgressionAdviceMessage({
      ...validAdvice,
      strategy: "manual",
      pain: "present",
      historyIncomplete: true,
    })).toBe("Progression suggestions are paused for this exercise.");
  });

  it("does not require historical data for user-managed progression", () => {
    expect(getProgressionAdviceMessage({
      ...validAdvice,
      strategy: "manual",
      historyIncomplete: true,
    })).toBe("You manage progression for this exercise.");
  });

  it("asks for valid targets before warning about incomplete history", () => {
    expect(getProgressionAdviceMessage({
      ...validAdvice,
      validTarget: false,
      historyIncomplete: true,
    })).toBe("Enter valid repetition targets.");
  });

  it("does not treat a history fetch failure as insufficient workout history", () => {
    expect(getProgressionAdviceMessage({
      ...validAdvice,
      historyIncomplete: true,
    })).toBe("Historical progression data could not be fully verified. This suggestion may be incomplete.");
  });
});
