export type ExerciseMove = {
  exerciseId: string;
  direction: -1 | 1;
};

export function moveExercise(
  order: string[],
  exerciseId: string,
  direction: -1 | 1,
) {
  const index = order.indexOf(exerciseId);
  const targetIndex = index + direction;
  if (index < 0 || targetIndex < 0 || targetIndex >= order.length) return order;

  const next = [...order];
  [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
  return next;
}

export function replayExerciseMoves(
  order: string[],
  moves: ExerciseMove[],
) {
  return moves.reduce(
    (current, move) =>
      moveExercise(current, move.exerciseId, move.direction),
    order,
  );
}

export function getMovesForDrop(
  order: string[],
  exerciseId: string,
  targetId: string,
): ExerciseMove[] {
  const sourceIndex = order.indexOf(exerciseId);
  const targetIndex = order.indexOf(targetId);
  if (
    sourceIndex < 0 ||
    targetIndex < 0 ||
    sourceIndex === targetIndex
  ) {
    return [];
  }

  const direction = sourceIndex < targetIndex ? 1 : -1;
  return Array.from(
    { length: Math.abs(targetIndex - sourceIndex) },
    () => ({ exerciseId, direction }),
  );
}

export class ExerciseReorderQueue {
  private committedOrder: string[];
  private moves: ExerciseMove[] = [];
  private processing = false;

  constructor(
    initialOrder: string[],
    private readonly persist: (
      move: ExerciseMove,
    ) => Promise<{ ok: boolean; error?: string }>,
    private readonly onOrder: (order: string[]) => void,
    private readonly onPending: (pending: boolean) => void,
    private readonly onError: (message: string) => void,
    private readonly onComplete: (success: boolean) => void,
  ) {
    this.committedOrder = initialOrder;
  }

  get order() {
    return replayExerciseMoves(this.committedOrder, this.moves);
  }

  get isProcessing() {
    return this.processing;
  }

  sync(order: string[]) {
    if (this.processing || this.moves.length > 0) return;
    this.committedOrder = order;
    this.onOrder(order);
  }

  enqueue(moves: ExerciseMove[]) {
    if (moves.length === 0) return;
    this.moves.push(...moves);
    this.onOrder(this.order);
    if (!this.processing) void this.flush();
  }

  private async flush() {
    this.processing = true;
    let success = true;
    this.onPending(true);
    while (this.moves.length > 0) {
      const move = this.moves[0];
      const nextOrder = moveExercise(
        this.committedOrder,
        move.exerciseId,
        move.direction,
      );
      if (nextOrder === this.committedOrder) {
        this.moves.shift();
        continue;
      }

      let result: { ok: boolean; error?: string };
      try {
        result = await this.persist(move);
      } catch {
        result = { ok: false };
      }
      if (!result.ok) {
        success = false;
        this.moves = [];
        this.onOrder(this.committedOrder);
        this.onError(result.error ?? "The exercise could not be reordered.");
        break;
      }

      this.committedOrder = nextOrder;
      this.moves.shift();
      this.onOrder(this.order);
    }

    this.processing = false;
    this.onPending(false);
    this.onComplete(success);
  }
}
