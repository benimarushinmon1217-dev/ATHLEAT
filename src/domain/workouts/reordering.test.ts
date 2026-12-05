import { describe, expect, it, vi } from "vitest";

import {
  ExerciseReorderQueue,
  getMovesForDrop,
  moveExercise,
} from "@/domain/workouts/reordering";

describe("workout exercise reordering", () => {
  it("moves an exercise by one position without changing other identifiers", () => {
    expect(moveExercise(["a", "b", "c"], "c", -1)).toEqual([
      "a",
      "c",
      "b",
    ]);
    expect(moveExercise(["a", "b"], "a", -1)).toEqual(["a", "b"]);
  });

  it("moves an exercise down and respects both ends of the order", () => {
    expect(moveExercise(["a", "b", "c"], "a", 1)).toEqual(["b", "a", "c"]);
    expect(moveExercise(["a", "b", "c"], "c", 1)).toEqual(["a", "b", "c"]);
    expect(moveExercise(["a", "b", "c"], "a", -1)).toEqual(["a", "b", "c"]);
  });

  it("turns a desktop drop into adjacent persisted moves", () => {
    expect(getMovesForDrop(["a", "b", "c", "d"], "d", "b")).toEqual([
      { exerciseId: "d", direction: -1 },
      { exerciseId: "d", direction: -1 },
    ]);
  });

  it("serializes rapid moves and replays queued intent after each save", async () => {
    const calls: string[] = [];
    const orders: string[][] = [];
    let activeSaves = 0;
    let maxActiveSaves = 0;
    const queue = new ExerciseReorderQueue(
      ["a", "b", "c"],
      async ({ exerciseId, direction }) => {
        calls.push(`${exerciseId}:${direction}`);
        activeSaves += 1;
        maxActiveSaves = Math.max(maxActiveSaves, activeSaves);
        await Promise.resolve();
        activeSaves -= 1;
        return { ok: true };
      },
      (order) => orders.push(order),
      vi.fn(),
      vi.fn(),
      vi.fn(),
    );

    queue.enqueue([
      { exerciseId: "c", direction: -1 },
      { exerciseId: "c", direction: -1 },
    ]);
    await vi.waitFor(() => expect(queue.isProcessing).toBe(false));

    expect(calls).toEqual(["c:-1", "c:-1"]);
    expect(maxActiveSaves).toBe(1);
    expect(queue.order).toEqual(["c", "a", "b"]);
    expect(orders[0]).toEqual(["c", "a", "b"]);
  });

  it("keeps all original exercise identifiers in the persisted move intent", async () => {
    const persisted: string[] = [];
    const queue = new ExerciseReorderQueue(
      ["exercise-a", "exercise-b", "exercise-c"],
      async ({ exerciseId }) => {
        persisted.push(exerciseId);
        return { ok: true };
      },
      vi.fn(),
      vi.fn(),
      vi.fn(),
      vi.fn(),
    );

    queue.enqueue([{ exerciseId: "exercise-c", direction: -1 }]);
    await vi.waitFor(() => expect(queue.isProcessing).toBe(false));

    expect(persisted).toEqual(["exercise-c"]);
    expect(queue.order).toEqual(["exercise-a", "exercise-c", "exercise-b"]);
  });

  it("rolls back optimistic and queued moves when persistence fails", async () => {
    const onOrder = vi.fn();
    const onError = vi.fn();
    const queue = new ExerciseReorderQueue(
      ["a", "b", "c"],
      async () => ({ ok: false, error: "Save failed." }),
      onOrder,
      vi.fn(),
      onError,
      vi.fn(),
    );

    queue.enqueue([
      { exerciseId: "c", direction: -1 },
      { exerciseId: "c", direction: -1 },
    ]);
    await vi.waitFor(() => expect(queue.isProcessing).toBe(false));

    expect(queue.order).toEqual(["a", "b", "c"]);
    expect(onOrder).toHaveBeenLastCalledWith(["a", "b", "c"]);
    expect(onError).toHaveBeenCalledWith("Save failed.");
  });

  it("rolls back and completes the queue when persistence rejects", async () => {
    const onOrder = vi.fn();
    const onPending = vi.fn();
    const onComplete = vi.fn();
    const queue = new ExerciseReorderQueue(
      ["a", "b"],
      async () => {
        throw new Error("Network error");
      },
      onOrder,
      onPending,
      vi.fn(),
      onComplete,
    );

    queue.enqueue([{ exerciseId: "b", direction: -1 }]);
    await vi.waitFor(() => expect(queue.isProcessing).toBe(false));

    expect(queue.order).toEqual(["a", "b"]);
    expect(onOrder).toHaveBeenLastCalledWith(["a", "b"]);
    expect(onPending).toHaveBeenLastCalledWith(false);
    expect(onComplete).toHaveBeenCalledWith(false);
  });
});
