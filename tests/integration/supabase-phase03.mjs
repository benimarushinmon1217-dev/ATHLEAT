import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import { fetchDisposableSupabase, requireDisposableServiceRole } from "./disposable-supabase.mjs";

const { url, key, serviceKey } = requireDisposableServiceRole();
const quotaWindow = Number(process.env.ATHLEAT_TEST_QUOTA_WINDOW_SECONDS ?? "600");
if (quotaWindow !== 600 && (!Number.isInteger(quotaWindow) || quotaWindow < 10 || quotaWindow > 30)) {
  throw new Error("Use the default 600-second quota window or a matching disposable reset window of 10–30 seconds.");
}

const client = (apiKey = key) => createClient(url, apiKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: fetchDisposableSupabase },
});

function must(result, operation) {
  if (result.error) throw new Error(`${operation} failed (${result.error.code ?? result.error.status ?? "unknown"})`);
  return result.data;
}

function assertDeniedOrNoRows(result, operation) {
  assert.ok(
    result.error?.code === "42501" ||
      (!result.error && Array.isArray(result.data) && result.data.length === 0),
    operation,
  );
}

function assertWorkoutSetRaceOutcome(result, operation) {
  const changed = !result.error && Array.isArray(result.data) && result.data.length === 1;
  const unchanged = !result.error && Array.isArray(result.data) && result.data.length === 0;
  const triggerRejected = result.error?.code === "P0001" &&
    result.error.message?.includes("Sets can only be changed during an active workout");
  assert.ok(changed || unchanged || result.error?.code === "42501" || triggerRejected, operation);
  return changed;
}

async function createSyntheticUser() {
  const connection = client();
  const email = `athleat-${randomUUID()}@example.com`;
  const password = `Synthetic-${randomUUID()}`;
  const { user } = must(await connection.auth.signUp({ email, password }), "signup");
  assert.ok(user);
  await connection.auth.signOut({ scope: "local" });
  const login = must(await connection.auth.signInWithPassword({ email, password }), "login");
  const restored = client();
  must(await restored.auth.setSession({
    access_token: login.session.access_token,
    refresh_token: login.session.refresh_token,
  }), "session restore");
  assert.equal(must(await restored.auth.getUser(), "identity").user.id, user.id);
  return { connection: restored, id: user.id };
}

const owner = await createSyntheticUser();
const other = await createSyntheticUser();
const anonymous = client();
const db = owner.connection;
const serviceDb = client(serviceKey);
const profile = must(await db.from("profiles").select("id,timezone").eq("id", owner.id).single(), "signup profile");
const profileInput = {
  p_display_name: "Synthetic user", p_age_years: 30, p_height_cm: 175,
  p_timezone: profile.timezone, p_preferred_units: "imperial",
  p_current_weight_kg: 75, p_goal_type: "maintain", p_target_weight_kg: 75,
  p_goal_pace_kg_per_week: 0, p_activity_level: "moderately_active",
  p_target_calories: 2290, p_target_protein_g: 120, p_target_carbohydrates_g: 250,
  p_target_fat_g: 90, p_target_source: "manual", p_calculation_method: "integration_fixture",
  p_calculation_inputs: {},
};
must(await db.rpc("save_profile_and_goals", profileInput), "complete synthetic onboarding");
const revisedProfile = {
  ...profileInput, p_target_calories: 2390, p_target_carbohydrates_g: 275,
};
const revisions = await Promise.all(Array.from({ length: 2 }, () => db.rpc("save_profile_and_goals", revisedProfile)));
for (const revision of revisions) must(revision, "concurrent target confirmation");
const targetHistory = must(await db.from("daily_targets").select("calories,effective_from,effective_to")
  .eq("user_id", owner.id).order("effective_from"), "owner target history");
assert.equal(targetHistory.length, 2);
assert.equal(targetHistory[0].calories, 2290);
assert.equal(targetHistory[0].effective_to, targetHistory[1].effective_from);
assert.equal(targetHistory[1].calories, 2390);
assert.equal(targetHistory[1].effective_to, null);
assert.deepEqual(must(await other.connection.from("daily_targets").select("id")
  .eq("user_id", owner.id), "target history isolation"), []);
const now = new Date();
const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
  timeZone: profile.timezone, year: "numeric", month: "2-digit", day: "2-digit",
}).formatToParts(now).map(({ type, value }) => [type, value]));
const localDate = `${parts.year}-${parts.month}-${parts.day}`;
const checkinDate = new Date(Date.parse(`${localDate}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
const tomorrow = new Date(Date.parse(`${localDate}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const copyDate = new Date(Date.parse(`${localDate}T00:00:00Z`) + 2 * 86_400_000).toISOString().slice(0, 10);

const ingredient = {
  food_name_snapshot: "Synthetic oats", brand_snapshot: null, source: "usda",
  data_type_snapshot: null, source_food_id: "synthetic", barcode: null,
  source_attribution: "Synthetic fixture", serving_description: "100 g",
  serving_size: 100, serving_unit: "g", nutrient_basis: "per_100g",
  basis_quantity: 100, basis_unit: "g", basis_calories: 380,
  basis_protein_g: null, basis_carbohydrates_g: null, basis_fat_g: null,
  quantity: 50, quantity_unit: "g", estimation_confidence: null, estimation_note: null,
};
const foodContext = {
  user_id: owner.id, meal_type: "breakfast", logged_at: now.toISOString(),
  local_date: localDate, timezone: profile.timezone,
};
const mealLog = must(await db.from("food_logs").insert({ ...ingredient, ...foodContext })
  .select("id,calories,protein_g").single(), "food log");
assert.equal(mealLog.calories, 190);
assert.equal(mealLog.protein_g, null);
const savedMeal = must(await db.from("saved_meals").insert({
  user_id: owner.id, name: "Synthetic saved meal", servings: 2, ingredients: [ingredient],
}).select("id").single(), "saved meal");
const recipe = must(await db.from("saved_meals").select("servings,ingredients").eq("id", savedMeal.id).single(), "reload saved recipe");
const scaledIngredient = { ...recipe.ingredients[0], quantity: recipe.ingredients[0].quantity * 3 / recipe.servings };
const copied = must(await db.from("food_logs").insert({ ...scaledIngredient, ...foodContext, meal_type: "lunch" })
  .select("calories,protein_g,basis_calories,source").single(), "log scaled recipe");
assert.deepEqual(copied, { calories: 285, protein_g: null, basis_calories: 380, source: "usda" });
assert.deepEqual(
  must(await db.from("food_logs").select("id,calories,protein_g").eq("id", mealLog.id).single(), "original log"),
  mealLog,
);
const localFoodLog = must(await db.from("food_logs").insert({
  ...ingredient,
  ...foodContext,
  food_name_snapshot: "Cooked white rice",
  source: "local",
  source_food_id: "philfct-a020",
  data_type_snapshot: "PhilFCT",
  source_attribution: "DOST-FNRI PhilFCT: Rice, well-milled, boiled (Food ID A020).",
  serving_description: "100 g cooked",
  serving_size: 100,
  serving_unit: "g",
  nutrient_basis: "per_100g",
  basis_quantity: 100,
  basis_unit: "g",
  basis_calories: 129,
  basis_protein_g: 2.1,
  basis_carbohydrates_g: 29.7,
  basis_fat_g: 0.2,
  quantity: 150,
  quantity_unit: "g",
  meal_type: "dinner",
}).select("id,user_id,source,source_food_id,data_type_snapshot,source_attribution,local_date,meal_type,quantity,quantity_unit,basis_calories,calories,protein_g,carbohydrates_g,fat_g").single(), "local Philippine food log");
const { id: localFoodLogId, ...localFoodSnapshot } = localFoodLog;
assert.deepEqual(localFoodSnapshot, {
  user_id: owner.id,
  source: "local",
  source_food_id: "philfct-a020",
  data_type_snapshot: "PhilFCT",
  source_attribution: "DOST-FNRI PhilFCT: Rice, well-milled, boiled (Food ID A020).",
  local_date: localDate,
  meal_type: "dinner",
  quantity: 150,
  quantity_unit: "g",
  basis_calories: 129,
  calories: 193.5,
  protein_g: 3.15,
  carbohydrates_g: 44.55,
  fat_g: 0.3,
});
assert.deepEqual(must(await other.connection.from("food_logs").select("id")
  .eq("id", localFoodLogId), "local food log isolation"), []);

const customFood = must(await db.from("food_items").insert({
  user_id: owner.id, name: "Synthetic custom food", serving_description: "One portion",
  serving_size: 1, serving_unit: "piece", calories: 120,
}).select("id").single(), "custom food");
const favorite = {
  user_id: owner.id, provider: "custom", provider_id: customFood.id,
  food_item_id: customFood.id, name: "Synthetic favorite", quantity: 1.5, quantity_unit: "serving",
};
must(await db.from("food_favorites").insert(favorite), "save favorite");
assert.equal(must(await db.from("food_favorites").select("quantity").eq("provider_id", customFood.id).single(), "reload favorite").quantity, 1.5);
assert.deepEqual(must(await other.connection.from("food_favorites").select("provider_id").eq("provider_id", customFood.id), "favorite isolation"), []);
assert.deepEqual(must(await other.connection.from("food_favorites").update({ quantity: 2 }).eq("provider_id", customFood.id).select("provider_id"), "favorite update isolation"), []);
assert.deepEqual(must(await other.connection.from("food_favorites").delete().eq("provider_id", customFood.id).select("provider_id"), "favorite delete isolation"), []);
assert.equal((await other.connection.from("food_favorites").insert({ ...favorite, user_id: other.id })).error?.code, "23503");
const localFavorite = {
  user_id: owner.id, provider: "local", provider_id: "philfct-a020",
  food_item_id: null, name: "Cooked white rice", quantity: 150, quantity_unit: "g",
};
must(await db.from("food_favorites").insert(localFavorite), "save local Philippine food favorite");
assert.deepEqual(
  must(await db.from("food_favorites").select("user_id,provider,provider_id,food_item_id,name,quantity,quantity_unit")
    .eq("provider", "local").eq("provider_id", "philfct-a020").single(), "reload local food favorite"),
  localFavorite,
);
assert.deepEqual(must(await other.connection.from("food_favorites").select("provider_id")
  .eq("provider", "local").eq("provider_id", "philfct-a020"), "local favorite isolation"), []);
assert.deepEqual(must(await other.connection.from("food_favorites").update({ quantity: 1 })
  .eq("provider", "local").eq("provider_id", "philfct-a020").select("provider_id"), "local favorite update isolation"), []);
assert.deepEqual(must(await other.connection.from("food_favorites").delete()
  .eq("provider", "local").eq("provider_id", "philfct-a020").select("provider_id"), "local favorite delete isolation"), []);

const planInput = {
  user_id: owner.id, name: "Synthetic future meal", meal_type: "snack",
  recipe_servings: 2, planned_servings: 3, ingredients: [ingredient],
};
const planned = must(await db.from("meal_plans").insert({ ...planInput, planned_date: localDate }).select("id").single(), "plan meal");
const futureMeal = must(await db.from("meal_plans").insert({ ...planInput, planned_date: tomorrow }).select("id").single(), "future meal");
const copyArgs = { p_source_date: tomorrow, p_target_date: copyDate };
assert.equal(must(await other.connection.rpc("copy_meal_plans", copyArgs), "copy hides another owner's source plans"), 0);
const copies = await Promise.all([db.rpc("copy_meal_plans", copyArgs), db.rpc("copy_meal_plans", copyArgs)]);
assert.deepEqual(copies.map((result) => must(result, "copy meal plan")).sort(), [0, 1]);
const copy = must(await db.from("meal_plans").select("copied_from_plan_id,planned_servings,ingredients")
  .eq("planned_date", copyDate).single(), "verify copied snapshot");
assert.equal(copy.copied_from_plan_id, futureMeal.id);
assert.equal(copy.planned_servings, 3);
assert.deepEqual(copy.ingredients, [ingredient]);
const sourceMonday = new Date(`${localDate}T12:00:00Z`);
sourceMonday.setUTCDate(sourceMonday.getUTCDate() + (8 - sourceMonday.getUTCDay()) % 7 + 7);
const targetMonday = new Date(sourceMonday);
targetMonday.setUTCDate(targetMonday.getUTCDate() + 7);
const sourceWeek = sourceMonday.toISOString().slice(0, 10);
const targetWeek = targetMonday.toISOString().slice(0, 10);
must(await db.from("meal_plans").insert({ ...planInput, planned_date: sourceWeek }), "seed weekly plan");
const weekArgs = { p_source_week_start: sourceWeek, p_target_week_start: targetWeek };
assert.equal(must(await other.connection.rpc("copy_meal_plan_week", weekArgs), "weekly copy hides foreign plans"), 0);
const weekCopies = await Promise.all([db.rpc("copy_meal_plan_week", weekArgs), db.rpc("copy_meal_plan_week", weekArgs)]);
assert.deepEqual(weekCopies.map((result) => must(result, "copy meal plan week")).sort(), [0, 1]);
assert.equal(must(await db.from("meal_plans").select("planned_servings")
  .eq("planned_date", targetWeek).single(), "weekly copy preserves portions").planned_servings, 3);
assert.deepEqual(must(await db.from("food_logs").select("id").eq("meal_type", "snack"), "plans are not consumed"), []);
assert.ok((await other.connection.rpc("log_meal_plan", { p_plan_id: planned.id })).error);
assert.ok((await db.rpc("log_meal_plan", { p_plan_id: futureMeal.id })).error);
const conversions = await Promise.all(Array.from({ length: 2 }, () => db.rpc("log_meal_plan", { p_plan_id: planned.id })));
assert.deepEqual(conversions.filter((result) => !result.error).map(({ data }) => data), [1]);
assert.deepEqual(must(await db.from("food_logs").select("calories,protein_g,local_date").eq("meal_type", "snack"), "planned meal converted once"),
  [{ calories: 285, protein_g: null, local_date: localDate }]);
assert.deepEqual(must(await db.from("meal_plans").select("id").eq("id", planned.id), "converted plan removed"), []);

const library = must(await db.from("exercise_library").select("id,secondary_muscles").eq("slug", "barbell-bench-press").single(), "exercise catalog");
const addedExercise = must(await db.from("exercise_library").select("name,primary_muscle,secondary_muscles")
  .eq("slug", "dumbbell-thruster").single(), "expanded catalog");
assert.equal(addedExercise.primary_muscle, "quadriceps");
assert.ok(addedExercise.secondary_muscles.includes("shoulders"));
const plan = [{ libraryId: library.id, customId: null, setCount: 16, repetitions: 8, loadLb: 65, restSeconds: 90 }];
const routineId = must(await db.rpc("save_workout_routine", { p_id: null, p_name: "Synthetic routine", p_exercises: plan }), "create routine");
assert.equal(must(await db.from("workout_routine_exercises").select("set_count")
  .eq("routine_id", routineId).single(), "persist sixteen-set routine").set_count, 16);
const updatedPlan = [{ ...plan[0], repetitions: 9 }];
assert.equal(must(await db.rpc("save_workout_routine", {
  p_id: routineId, p_name: "Updated synthetic routine", p_exercises: updatedPlan,
}), "edit routine"), routineId);
const duplicateId = must(await db.rpc("save_workout_routine", {
  p_id: null, p_name: "Synthetic routine copy", p_exercises: updatedPlan,
}), "duplicate routine plan");
assert.notEqual(duplicateId, routineId);
assert.ok((await other.connection.rpc("start_workout_routine", { p_id: routineId })).error);
assert.ok((await anonymous.rpc("start_workout_routine", { p_id: routineId })).error);

const emptyRoutine = must(await db.from("workout_routines").insert({
  user_id: owner.id, name: "Synthetic empty routine",
}).select("id").single(), "empty plan rollback fixture");
assert.ok((await db.rpc("start_workout_routine", { p_id: emptyRoutine.id })).error);
assert.deepEqual(must(await db.from("workouts").select("id").eq("status", "in_progress"), "verify empty start rollback"), []);

const scheduled = must(await db.from("workout_schedule").insert({
  user_id: owner.id, local_date: localDate, kind: "workout", routine_id: routineId, routine_name: "Updated synthetic routine",
}).select("id").single(), "schedule workout");
const futureWorkout = must(await db.from("workout_schedule").insert({
  user_id: owner.id, local_date: tomorrow, kind: "workout", routine_id: duplicateId, routine_name: "Synthetic routine copy",
}).select("id").single(), "schedule future workout");
assert.ok((await db.rpc("start_scheduled_workout", { p_id: futureWorkout.id })).error);
assert.ok((await other.connection.rpc("start_scheduled_workout", { p_id: scheduled.id })).error);
const starts = await Promise.all(Array.from({ length: 2 }, () => db.rpc("start_scheduled_workout", { p_id: scheduled.id })));
const successful = starts.filter((result) => !result.error);
assert.equal(successful.length, 1);
const workoutId = successful[0].data;
assert.equal(must(await db.from("workout_schedule").select("workout_id").eq("id", scheduled.id).single(), "verify schedule link").workout_id, workoutId);
assert.deepEqual(must(await db.from("workouts").select("id").eq("status", "in_progress"), "verify one active workout"), [{ id: workoutId }]);
const startedExercise = must(await db.from("workout_exercises").select("id,planned_rest_seconds,secondary_muscles_snapshot")
  .eq("workout_id", workoutId).single(), "routine exercise snapshot");
assert.equal(startedExercise.planned_rest_seconds, 90);
assert.deepEqual(startedExercise.secondary_muscles_snapshot, library.secondary_muscles);
assert.equal((await db.from("workout_exercises").update({ secondary_muscles_snapshot: [] })
  .eq("id", startedExercise.id).select("id")).error?.code, "23514");
const sets = must(await db.from("workout_sets").select("set_number,repetitions,load_lb,completed")
  .eq("workout_exercise_id", startedExercise.id), "routine sets");
assert.deepEqual(sets, Array.from({ length: 16 }, (_, index) => ({
  set_number: index + 1, repetitions: 9, load_lb: 65, completed: false,
})));
const set = must(await db.from("workout_sets").select("id").eq("workout_exercise_id", startedExercise.id)
  .eq("set_number", 1).single(), "first workout set");
const secondSet = must(await db.from("workout_sets").select("id").eq("workout_exercise_id", startedExercise.id)
  .eq("set_number", 2).single(), "second workout set");
const goal = must(await db.from("goals").select("id").eq("user_id", owner.id)
  .is("effective_to", null).single(), "active goal");
const checkin = must(await db.rpc("create_body_progress_checkin", {
  p_local_date: checkinDate, p_timezone: profile.timezone, p_weight_kg: 75,
  p_waist_cm: null, p_body_fat_percent: null, p_notes: "Synthetic check-in",
}), "progress check-in");
const weight = must(await db.from("body_measurements").select("id").eq("check_in_id", checkin).single(), "weight");

for (const [table, id, update] of [
  ["food_logs", mealLog.id, { quantity: 51 }],
  ["food_items", customFood.id, { name: "Unauthorized" }],
  ["workouts", workoutId, { name: "Unauthorized" }],
  ["workout_exercises", startedExercise.id, { position: 9 }],
  ["workout_sets", set.id, { repetitions: 20 }],
  ["workout_routines", routineId, { name: "Unauthorized" }],
  ["workout_schedule", futureWorkout.id, { skipped: true }],
  ["saved_meals", savedMeal.id, { name: "Unauthorized" }],
  ["meal_plans", futureMeal.id, { planned_servings: 11 }],
  ["body_measurements", weight.id, { value: 76 }],
  ["profiles", profile.id, { display_name: "Unauthorized" }],
  ["goals", goal.id, { target_weight_kg: 76 }],
]) {
  for (const requester of [other.connection, anonymous]) {
    for (const query of [
      requester.from(table).select("id").eq("id", id),
      requester.from(table).update(update).eq("id", id).select("id"),
      requester.from(table).delete().eq("id", id).select("id"),
    ]) {
      const result = await query;
      assert.ok(result.error?.code === "42501" || (!result.error && result.data.length === 0), `Isolation failed for ${table}`);
    }
  }
  assert.equal(must(await db.from(table).select("id").eq("id", id).single(), `owner read ${table}`).id, id);
}

const foreignInserts = await Promise.all([
  other.connection.from("food_logs").insert({ ...ingredient, ...foodContext }),
  other.connection.from("meal_plans").insert({ ...planInput, planned_date: copyDate }),
  other.connection.from("workout_routines").insert({ user_id: owner.id, name: "Synthetic foreign routine" }),
]);
assert.deepEqual(foreignInserts.map(({ error }) => error?.code), ["42501", "42501", "42501"]);

must(await db.from("workout_sets").update({ completed: true }).eq("id", secondSet.id)
  .select("id").single(), "save set that keeps the workout complete");
const completedAt = new Date().toISOString();
const [setUpdateRace, setInsertRace, ...completions] = await Promise.all([
  db.from("workout_sets").update({ repetitions: 10, completed: true })
    .eq("id", set.id).select("id"),
  db.from("workout_sets").insert({
    user_id: owner.id,
    workout_exercise_id: startedExercise.id,
    set_number: 17,
    repetitions: 8,
    load_lb: null,
  }).select("id"),
  ...Array.from({ length: 2 }, () => db.from("workouts")
    .update({ status: "completed", completed_at: completedAt }).eq("id", workoutId)
    .eq("status", "in_progress").select("id")),
]);
const setUpdatedBeforeFinish = assertWorkoutSetRaceOutcome(
  setUpdateRace,
  "set update versus workout completion returned an unexpected result",
);
const setInsertedBeforeFinish = assertWorkoutSetRaceOutcome(
  setInsertRace,
  "set insert versus workout completion returned an unexpected result",
);
assert.equal(completions.map((result) => must(result, "competing workout finish")).flat().length, 1);
const completedWorkout = must(await db.from("workouts").select("status")
  .eq("id", workoutId).single(), "verify finished workout");
assert.equal(completedWorkout.status, "completed");
if (setInsertedBeforeFinish) {
  must(await db.from("workout_sets").select("id")
    .eq("workout_exercise_id", startedExercise.id).eq("set_number", 17).single(),
  "verify accepted workout set insert race");
} else {
  assert.equal(must(await db.from("workout_sets").select("id")
    .eq("workout_exercise_id", startedExercise.id).eq("set_number", 17),
  "verify rejected workout set insert race").length, 0);
}
const postCompletionSetInsert = await db.from("workout_sets").insert({
  user_id: owner.id,
  workout_exercise_id: startedExercise.id,
  set_number: 18,
  repetitions: 8,
  load_lb: null,
}).select("id");
assert.ok(
  postCompletionSetInsert.error?.code === "42501" ||
    (postCompletionSetInsert.error?.code === "P0001" &&
      postCompletionSetInsert.error.message?.includes("Sets can only be changed during an active workout")) ||
    (!postCompletionSetInsert.error && postCompletionSetInsert.data?.length === 0),
  "a set insert after workout completion was allowed",
);
assert.equal(must(await db.from("workout_sets").select("id")
  .eq("workout_exercise_id", startedExercise.id).eq("set_number", 18),
"verify post-completion set insert rejection").length, 0);
const completedSetUpdate = await db.from("workout_sets").update({ repetitions: 10 })
  .eq("id", set.id).select("id");
assert.ok(completedSetUpdate.error?.code === "42501" || completedSetUpdate.data?.length === 0,
  "completed workout set update was allowed");
const completedSetDelete = await db.from("workout_sets").delete().eq("id", set.id).select("id");
assert.ok(completedSetDelete.error?.code === "42501" || completedSetDelete.data?.length === 0,
  "completed workout set delete was allowed");
const retainedCompletedSets = must(await db.from("workout_sets").select("id,completed,repetitions")
  .eq("workout_exercise_id", startedExercise.id).in("id", [set.id, secondSet.id]), "verify completed workout history");
assert.deepEqual(retainedCompletedSets.map(({ id }) => id).sort(), [set.id, secondSet.id].sort());
const racedSet = retainedCompletedSets.find(({ id }) => id === set.id);
const completionSet = retainedCompletedSets.find(({ id }) => id === secondSet.id);
assert.equal(racedSet.completed, setUpdatedBeforeFinish);
assert.equal(racedSet.repetitions, setUpdatedBeforeFinish ? 10 : 9);
assert.equal(completionSet.completed, true);
const routineStarts = await Promise.all([
  db.rpc("start_workout_routine", { p_id: routineId }),
  db.rpc("start_workout_routine", { p_id: duplicateId }),
]);
const newRoutineStarts = routineStarts.filter((result) => !result.error);
assert.equal(newRoutineStarts.length, 1);
assert.equal(must(await db.from("workouts").select("id")
  .eq("status", "in_progress"), "routine concurrency active workout").length, 1);
const unlinkedWorkoutId = newRoutineStarts[0].data;
const unlinkedExercise = must(await db.from("workout_exercises").select("id")
  .eq("workout_id", unlinkedWorkoutId).single(), "unlinked workout exercise");
const deleteRaceSet = must(await db.from("workout_sets").select("id")
  .eq("workout_exercise_id", unlinkedExercise.id).eq("set_number", 1).single(), "delete race set");
const retainedRaceSet = must(await db.from("workout_sets").select("id")
  .eq("workout_exercise_id", unlinkedExercise.id).eq("set_number", 2).single(), "retained race set");
must(await db.from("workout_sets").update({ completed: true }).eq("id", retainedRaceSet.id)
  .select("id").single(), "complete retained set before delete race");
const deleteRaceAt = new Date().toISOString();
const [setDeleteRace, ...unlinkedCompletions] = await Promise.all([
  db.from("workout_sets").delete().eq("id", deleteRaceSet.id).select("id"),
  ...Array.from({ length: 2 }, () => db.from("workouts")
    .update({ status: "completed", completed_at: deleteRaceAt }).eq("id", unlinkedWorkoutId)
    .eq("status", "in_progress").select("id")),
]);
const setDeletedBeforeFinish = assertWorkoutSetRaceOutcome(
  setDeleteRace,
  "set delete versus workout completion returned an unexpected result",
);
assert.equal(unlinkedCompletions.map((result) => must(result, "competing unlinked workout finish")).flat().length, 1);
assert.equal(must(await db.from("workouts").select("status").eq("id", unlinkedWorkoutId).single(),
  "verify completed unlinked workout").status, "completed");
const unlinkedSetsAfterRace = must(await db.from("workout_sets").select("id,completed")
  .eq("workout_exercise_id", unlinkedExercise.id).in("id", [deleteRaceSet.id, retainedRaceSet.id]),
"verify workout set delete race");
assert.ok(unlinkedSetsAfterRace.some(({ id, completed }) => id === retainedRaceSet.id && completed));
assert.equal(unlinkedSetsAfterRace.some(({ id }) => id === deleteRaceSet.id), !setDeletedBeforeFinish);
assert.equal((await db.from("workout_schedule").update({ workout_id: unlinkedWorkoutId })
  .eq("id", futureWorkout.id).select("id")).error?.code, "42501");
assert.equal(must(await db.from("workout_schedule").select("workout_id").eq("id", futureWorkout.id)
  .single(), "future schedule remains unlinked").workout_id, null);

const quota = await Promise.all(Array.from({ length: 16 }, () => db.rpc("consume_ai_quota")));
const results = quota.map((result) => must(result, "parallel quota consumption"));
assert.equal(results.filter((seconds) => seconds === 0).length, 10);
assert.equal(results.filter((seconds) => seconds > 0 && seconds <= quotaWindow).length, 6);
assert.equal(must(await other.connection.rpc("consume_ai_quota"), "independent second-user quota"), 0);
assert.ok((await anonymous.rpc("consume_ai_quota")).error);
if (quotaWindow !== 600) {
  await delay((Math.max(...results) + 1) * 1000);
  assert.equal(must(await db.rpc("consume_ai_quota"), "consume after reset"), 0);
}

for (const requester of [db, other.connection, anonymous]) {
  assert.ok((await requester.rpc("purge_due_account_deletions")).error,
    "Only the service role may execute the purge RPC");
}
assert.ok((await anonymous.rpc("request_account_deletion")).error,
  "Anonymous callers cannot request account deletion");

const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
const initialDeletion = must(await db.rpc("request_account_deletion"), "request account deletion");
assert.equal(initialDeletion.length, 1);
assert.equal(Date.parse(initialDeletion[0].delete_after) - Date.parse(initialDeletion[0].requested_at), sevenDaysMs);
assert.deepEqual(must(await other.connection.from("account_deletion_requests")
  .select("user_id").eq("user_id", owner.id), "deletion request isolation"), []);
const unauthorizedRequestUpdate = await other.connection.from("account_deletion_requests")
  .update({ delete_after: new Date(0).toISOString() }).eq("user_id", owner.id).select("user_id");
assertDeniedOrNoRows(unauthorizedRequestUpdate, "Another user cannot change the owner's deletion deadline");
const unauthorizedRequestDelete = await other.connection.from("account_deletion_requests")
  .delete().eq("user_id", owner.id).select("user_id");
assertDeniedOrNoRows(unauthorizedRequestDelete, "Another user cannot remove the owner's deletion request");
const requestAfterIsolation = must(await serviceDb.from("account_deletion_requests")
  .select("requested_at,delete_after").eq("user_id", owner.id).single(), "verify protected deletion request");
assert.equal(Date.parse(requestAfterIsolation.requested_at), Date.parse(initialDeletion[0].requested_at));
assert.equal(Date.parse(requestAfterIsolation.delete_after), Date.parse(initialDeletion[0].delete_after));

assert.equal(must(await db.rpc("cancel_account_deletion"), "cancel account deletion"), true);
assert.deepEqual(must(await serviceDb.from("account_deletion_requests").select("user_id")
  .eq("user_id", owner.id), "verify cancellation"), []);
assert.equal(must(await db.from("profiles").select("id").eq("id", owner.id).single(),
  "profile remains after cancellation").id, owner.id);
assert.equal(must(await db.auth.getUser(), "auth remains after cancellation").user.id, owner.id);

const finalDeletion = must(await db.rpc("request_account_deletion"), "re-request account deletion");
assert.equal(finalDeletion.length, 1);
assert.equal(Date.parse(finalDeletion[0].delete_after) - Date.parse(finalDeletion[0].requested_at), sevenDaysMs);
const dueBefore = must(await serviceDb.from("account_deletion_requests").select("user_id")
  .lte("delete_after", new Date().toISOString()), "check for unrelated due deletion requests");
assert.deepEqual(dueBefore, [], "Refuse to purge when an unrelated deletion request is already due");
const forcedDueDate = new Date(Date.now() - 60_000).toISOString();
const forcedRequestedAt = new Date(Date.parse(forcedDueDate) - sevenDaysMs).toISOString();
const forcedDue = must(await serviceDb.from("account_deletion_requests")
  .update({ requested_at: forcedRequestedAt, delete_after: forcedDueDate }).eq("user_id", owner.id)
  .select("user_id,requested_at,delete_after").single(), "force only synthetic request due on loopback");
assert.equal(forcedDue.user_id, owner.id);
assert.ok(Date.parse(forcedDue.delete_after) <= Date.now());
assert.equal(Date.parse(forcedDue.delete_after) - Date.parse(forcedDue.requested_at), sevenDaysMs);
const dueForPurge = must(await serviceDb.from("account_deletion_requests").select("user_id")
  .lte("delete_after", new Date().toISOString()), "verify due deletion isolation");
assert.deepEqual(dueForPurge, [{ user_id: owner.id }], "Purge only the synthetic owner request");
assert.equal(must(await serviceDb.rpc("purge_due_account_deletions"), "purge due synthetic account"), 1);
const removedAuth = await serviceDb.auth.admin.getUserById(owner.id);
assert.ok(removedAuth.error?.status === 404 || (!removedAuth.error && removedAuth.data?.user === null),
  "The synthetic Auth user is permanently removed after purge");
assert.deepEqual(must(await serviceDb.from("profiles").select("id").eq("id", owner.id),
  "verify profile cascade after purge"), []);
assert.deepEqual(must(await serviceDb.from("account_deletion_requests").select("user_id")
  .eq("user_id", owner.id), "verify deletion request cleanup"), []);
assert.equal(must(await other.connection.auth.getUser(), "other account survives purge").user.id, other.id);
assert.equal(must(await serviceDb.from("profiles").select("id").eq("id", other.id).single(),
  "other profile survives purge").id, other.id);

const signOut = await other.connection.auth.signOut();
assert.ifError(signOut.error);
const session = must(await other.connection.auth.getSession(), "signed-out session");
assert.equal(session.session, null);
must(await serviceDb.auth.admin.deleteUser(other.id), "remove remaining synthetic integration user");

console.log("Passed two-user auth and targets, local food, meal copying and conversion, workout scheduling, record isolation, concurrent AI quota checks, and account deletion lifecycle.");
