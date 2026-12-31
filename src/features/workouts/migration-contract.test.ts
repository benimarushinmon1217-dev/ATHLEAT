import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  join(
    process.cwd(),
    "supabase",
    "migrations",
    "20261106194000_workout_tracking.sql",
  ),
  "utf8",
);
const reorderCorrection = readFileSync(
  join(
    process.cwd(),
    "supabase",
    "migrations",
    "20261106210000_workout_reorder_rpc_correction.sql",
  ),
  "utf8",
);
const loadUnitMigration = readFileSync(
  join(
    process.cwd(),
    "supabase",
    "migrations",
    "20261106220000_workout_loads_in_pounds.sql",
  ),
  "utf8",
);
const profileUnitsMigration = readFileSync(
  join(
    process.cwd(),
    "supabase",
    "migrations",
    "20261106221000_default_imperial_profile_units.sql",
  ),
  "utf8",
);
const metricProfileUnitsMigration = readFileSync(
  join(
    process.cwd(),
    "supabase",
    "migrations",
    "20261229150000_default_metric_profile_units.sql",
  ),
  "utf8",
);
const childForeignKeyIndexes = readFileSync(
  join(
    process.cwd(),
    "supabase",
    "migrations",
    "20261229140000_child_foreign_key_indexes.sql",
  ),
  "utf8",
);
const activeWorkoutSetMigration = readFileSync(
  join(
    process.cwd(),
    "supabase",
    "migrations",
    "20261230100000_restrict_completed_workout_set_changes.sql",
  ),
  "utf8",
);
const activeWorkoutSetRaceMigration = readFileSync(
  join(
    process.cwd(),
    "supabase",
    "migrations",
    "20261230120000_protect_workout_set_insert_races.sql",
  ),
  "utf8",
);
const workoutData = readFileSync(
  join(process.cwd(), "src", "features", "workouts", "data.ts"),
  "utf8",
);
const workoutRaceIntegration = readFileSync(
  join(process.cwd(), "tests", "integration", "supabase-phase03.mjs"),
  "utf8",
);

describe("workout migration security contract", () => {
  it("enables row-level security for every user-owned workout table", () => {
    for (const table of [
      "custom_exercises",
      "workouts",
      "workout_exercises",
      "workout_sets",
    ]) {
      expect(migration).toMatch(
        new RegExp(`alter table public\\.${table} enable row level security;`),
      );
      for (const operation of ["select", "insert", "update", "delete"]) {
        expect(migration).toMatch(
          new RegExp(`on public\\.${table} for ${operation}`, "i"),
        );
      }
    }
  });

  it("uses authenticated owner policies and same-user foreign keys", () => {
    expect(migration).toContain("(select auth.uid()) = user_id");
    expect(migration).toContain("references public.workouts (id, user_id)");
    expect(migration).toContain(
      "references public.workout_exercises (id, user_id)",
    );
    expect(migration).toContain(
      "references public.custom_exercises (id, user_id)",
    );
    expect(migration).toContain(
      'create policy "Authenticated users can read the exercise library"',
    );
  });

  it("preserves completed workouts based on sets across all exercises", () => {
    expect(migration).toContain("v_workout_id uuid;");
    expect(migration).toContain("and we.workout_id = v_workout_id");
  });

  it("replaces the RPC without the redundant unqualified constraint statement", () => {
    expect(migration).toContain(
      "unique (workout_id, position) deferrable initially deferred",
    );
    expect(migration).toContain(
      "set constraints workout_exercises_workout_position_key deferred",
    );
    expect(reorderCorrection).toContain(
      "create or replace function public.move_workout_exercise(",
    );
    expect(reorderCorrection).toContain("security invoker");
    expect(reorderCorrection).toContain("set search_path = ''");
    expect(reorderCorrection).not.toMatch(/set constraints/i);
    expect(reorderCorrection).toContain("(select auth.uid())");
    expect(reorderCorrection).toContain("status = 'in_progress'");
  });

  it("swaps positions in place without touching workout exercises or sets as records", () => {
    const functionBody =
      reorderCorrection.split("as $$")[1]?.split("$$;")[0] ?? "";
    expect(functionBody.match(/update public\.workout_exercises/gi)).toHaveLength(2);
    expect(functionBody).not.toMatch(/delete\s+from\s+public\.workout_(exercises|sets)/i);
    expect(functionBody).not.toMatch(/insert\s+into\s+public\.workout_(exercises|sets)/i);
    expect(functionBody).toContain("set position = v_neighbor_position");
    expect(functionBody).toContain("set position = v_current_position");
  });

  it("migrates kilogram loads once by renaming the canonical column and converting its values", () => {
    expect(loadUnitMigration).toContain(
      "lock table public.workout_sets in access exclusive mode",
    );
    expect(loadUnitMigration).toContain(
      "rename column load_kg to load_lb",
    );
    expect(loadUnitMigration).toContain(
      "set load_lb = round(load_lb * 2.2046226218, 3)",
    );
    expect(loadUnitMigration).toContain(
      "disable trigger set_workout_sets_updated_at",
    );
    expect(loadUnitMigration).toContain(
      "enable trigger set_workout_sets_updated_at",
    );
    expect(loadUnitMigration).toContain(
      "if v_has_kg_column and not v_has_lb_column then",
    );
    expect(loadUnitMigration).toContain(
      "v_lb_column_comment is distinct from",
    );
    expect(loadUnitMigration).toContain("refusing to guess whether values need conversion");
    expect(loadUnitMigration).not.toMatch(
      /update\s+public\.workout_sets\s+set\s+(?!load_lb\b)[a-z_]+/i,
    );
    expect(loadUnitMigration).not.toMatch(
      /(?:insert\s+into|delete\s+from)\s+public\.workout_(?:sets|exercises)/i,
    );
    expect(loadUnitMigration).not.toMatch(
      /set\s+[^;]*(?:id|repetitions|notes|completed|created_at|updated_at)\s*=/i,
    );
    expect(loadUnitMigration).toContain(
      "workout_sets_load_lb_check",
    );
  });

  it("changes the default unit without rewriting saved user preferences", () => {
    expect(profileUnitsMigration).toContain(
      "alter column preferred_units set default 'imperial'",
    );
    expect(profileUnitsMigration).not.toMatch(/\bupdate\s+public\.profiles\b/i);
  });

  it("uses metric for new profiles without rewriting saved user preferences", () => {
    expect(metricProfileUnitsMigration).toContain(
      "alter column preferred_units set default 'metric'",
    );
    expect(metricProfileUnitsMigration).not.toMatch(
      /\bupdate\s+public\.profiles\b/i,
    );
  });

  it("queries the canonical load_lb column explicitly to fail clearly on an unapplied migration", () => {
    expect(workoutData).toContain(
      '"id,user_id,workout_exercise_id,set_number,repetitions,load_lb,set_type,completed,notes,created_at,updated_at"',
    );
    expect(workoutData).toContain("isMissingWorkoutLoadPoundsColumn");
  });

  it("indexes the child columns of composite foreign keys in constraint order", () => {
    expect(childForeignKeyIndexes).toContain(
      "on public.food_logs (food_item_id, user_id)",
    );
    expect(childForeignKeyIndexes).toContain(
      "on public.workout_exercises (workout_id, user_id)",
    );
    expect(childForeignKeyIndexes).toContain(
      "on public.workout_exercises (custom_exercise_id, user_id)",
    );
    expect(childForeignKeyIndexes).toContain(
      "on public.workout_sets (workout_exercise_id, user_id)",
    );
  });

  it("restricts workout set updates and deletes to owner-owned active workouts", () => {
    expect(activeWorkoutSetMigration).toContain(
      'drop policy if exists "Users can update their own workout sets"',
    );
    expect(activeWorkoutSetMigration).toContain(
      'drop policy if exists "Users can delete their own workout sets"',
    );

    for (const policyName of [
      'create policy "Users can update their own active workout sets"',
      'create policy "Users can delete their own active workout sets"',
    ]) {
      const policy = activeWorkoutSetMigration.match(
        new RegExp(`${policyName}[\\s\\S]*?;`, "i"),
      )?.[0] ?? "";
      expect(policy).toContain("(select auth.uid()) = user_id");
      expect(policy).toContain("w.status = 'in_progress'");
      expect(policy).toContain("we.id = workout_exercise_id");
    }
    expect(activeWorkoutSetMigration).toMatch(/for update[\s\S]*?with check/i);
    expect(activeWorkoutSetMigration).toMatch(/for delete[\s\S]*?using/i);
  });

  it("serializes set changes against workout completion and cascade deletion", () => {
    expect(migration).toMatch(
      /create trigger keep_completed_workout_recorded_before_write\s+before update or delete on public\.workout_sets\s+for each row execute function public\.keep_completed_workout_recorded\(\);/i,
    );
    expect(activeWorkoutSetRaceMigration).toContain("pg_catalog.pg_trigger_depth() > 1");
    expect(activeWorkoutSetRaceMigration).toMatch(/for update of w/i);
    expect(activeWorkoutSetRaceMigration).toMatch(/not found or v_status <> 'in_progress'/i);
    expect(activeWorkoutSetRaceMigration).toMatch(
      /row\(new\.user_id, new\.workout_exercise_id\)[\s\S]*?row\(old\.user_id, old\.workout_exercise_id\)/i,
    );
  });

  it("includes concurrent set update and delete checks in disposable workout integration", () => {
    expect(workoutRaceIntegration).toMatch(
      /const \[setUpdateRace, setInsertRace, \.\.\.completions\] = await Promise\.all\(\[/,
    );
    expect(workoutRaceIntegration).toMatch(
      /const \[setDeleteRace, \.\.\.unlinkedCompletions\] = await Promise\.all\(\[/,
    );
    expect(workoutRaceIntegration).toContain(
      "set update versus workout completion returned an unexpected result",
    );
    expect(workoutRaceIntegration).toContain(
      "set insert versus workout completion returned an unexpected result",
    );
    expect(workoutRaceIntegration).toContain(
      'assert.ok(Date.parse(insertedSet.created_at) <= Date.parse(completedWorkout.updated_at)',
    );
    expect(workoutRaceIntegration).toContain(
      "set delete versus workout completion returned an unexpected result",
    );
  });

  it("asserts serialized race winners and final workout history", () => {
    for (const assertion of [
      'assert.equal(completions.map((result) => must(result, "competing workout finish")).flat().length, 1);',
      'assert.equal(completedWorkout.status, "completed");',
      'assert.equal(must(await db.from("workout_sets").select("id")\n    .eq("workout_exercise_id", startedExercise.id).eq("set_number", 17),\n  "verify rejected workout set insert race").length, 0);',
      "assert.deepEqual(retainedCompletedSets.map(({ id }) => id).sort(), [set.id, secondSet.id].sort());",
      "assert.equal(racedSet.completed, setUpdatedBeforeFinish);",
      "assert.equal(racedSet.repetitions, setUpdatedBeforeFinish ? 10 : 9);",
      "assert.equal(completionSet.completed, true);",
      'assert.equal(unlinkedCompletions.map((result) => must(result, "competing unlinked workout finish")).flat().length, 1);',
      'assert.equal(must(await db.from("workouts").select("status").eq("id", unlinkedWorkoutId).single(),\n  "verify completed unlinked workout").status, "completed");',
      "assert.ok(unlinkedSetsAfterRace.some(({ id, completed }) => id === retainedRaceSet.id && completed));",
      "assert.equal(unlinkedSetsAfterRace.some(({ id }) => id === deleteRaceSet.id), !setDeletedBeforeFinish);",
    ]) {
      expect(workoutRaceIntegration).toContain(assertion);
    }
  });
});
