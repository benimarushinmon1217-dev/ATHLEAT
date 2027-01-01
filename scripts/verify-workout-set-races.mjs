import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

const containerName = `athleat-race-${randomUUID().slice(0, 8)}`;
const advisoryKey = 20261230110000;
const psqlArgs = [
  "psql",
  "-X",
  "-qAt",
  "-v",
  "ON_ERROR_STOP=1",
  "-h",
  "127.0.0.1",
  "-U",
  "postgres",
  "-d",
  "postgres",
];

function docker(args, options = {}) {
  const result = spawnSync("docker", args, {
    encoding: "utf8",
    maxBuffer: 1024 * 1024,
    ...options,
  });
  if (result.error) throw result.error;
  return result;
}

function openPsql(applicationName) {
  const child = spawn("docker", [
    "exec", "-i", "--env", `PGAPPNAME=${applicationName}`,
    containerName, ...psqlArgs,
  ], { stdio: ["pipe", "pipe", "pipe"] });
  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8").on("data", (chunk) => { stdout += chunk; });
  child.stderr.setEncoding("utf8").on("data", (chunk) => { stderr += chunk; });
  let resolveExit;
  const exited = new Promise((resolve) => { resolveExit = resolve; });
  child.once("error", (error) => resolveExit({ code: null, error, stdout, stderr }));
  child.once("close", (code, signal) => resolveExit({ code, signal, stdout, stderr }));

  return {
    send(sql) {
      child.stdin.write(`${sql}\n`);
    },
    end() {
      child.stdin.end();
    },
    async waitForOutput(value, timeoutMs = 10_000) {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (stdout.includes(value)) return;
        const result = await Promise.race([
          exited,
          new Promise((resolve) => setTimeout(() => resolve(null), 25)),
        ]);
        if (result) throw new Error(`PostgreSQL session ended before ${value}: ${result.stderr}`);
      }
      throw new Error(`Timed out waiting for PostgreSQL session output ${value}.`);
    },
    exited,
    kill() {
      child.kill("SIGTERM");
    },
  };
}

function runPsql(sql, applicationName = "athleat-race-setup") {
  const result = docker([
    "exec", "-i", "--env", `PGAPPNAME=${applicationName}`,
    containerName, ...psqlArgs,
  ], { input: sql });
  if (result.status !== 0) {
    throw new Error(`Disposable PostgreSQL fixture failed: ${result.stderr || result.stdout}`);
  }
  return result.stdout.trim();
}

async function waitForLock(applicationName) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const count = runPsql(
      `select count(*) from pg_catalog.pg_stat_activity where application_name = '${applicationName}' and state = 'active' and wait_event_type = 'Lock';`,
      "athleat-race-monitor",
    );
    if (count === "1") return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`PostgreSQL session ${applicationName} did not reach the expected row-lock wait.`);
}

async function rejectMutationAfterCompletion({ label, workoutId, userId, mutationSql, expectedError = "Sets can only be changed during an active workout" }) {
  const holderName = `race-holder-${label}`;
  const mutationName = `race-mutation-${label}`;
  const coordinator = openPsql(`race-coordinator-${label}`);
  let holder;
  let mutation;
  try {
    coordinator.send(`select pg_advisory_lock(${advisoryKey}); select 'coordinator-ready-${label}';`);
    await coordinator.waitForOutput(`coordinator-ready-${label}`);

    holder = openPsql(holderName);
    holder.send(`begin; update public.workouts set status = 'completed' where id = '${workoutId}' and user_id = '${userId}'; select pg_advisory_lock(${advisoryKey}); commit;`);
    holder.end();
    await waitForLock(holderName);

    mutation = openPsql(mutationName);
    mutation.send(mutationSql);
    mutation.end();
    await waitForLock(mutationName);

    coordinator.send(`select pg_advisory_unlock(${advisoryKey}); select 'coordinator-released-${label}';`);
    await coordinator.waitForOutput(`coordinator-released-${label}`);
    coordinator.end();

    const [holderResult, mutationResult] = await Promise.all([holder.exited, mutation.exited]);
    if (holderResult.code !== 0) {
      throw new Error(`Workout completion failed during ${label}: ${holderResult.stderr}`);
    }
    if (mutationResult.code === 0 || !`${mutationResult.stderr}${mutationResult.stdout}`.includes(expectedError)) {
      throw new Error(`The ${label} mutation did not fail after completion: ${mutationResult.stderr || mutationResult.stdout}`);
    }
  } finally {
    coordinator.end();
    holder?.kill();
    mutation?.kill();
  }
}

let containerStarted = false;
try {
  const start = docker([
    "run", "--detach", "--rm", "--network", "none", "--name", containerName,
    "--env", "POSTGRES_PASSWORD=athleat-disposable-test-only", "postgres:17-alpine",
  ]);
  if (start.status !== 0) throw new Error(`Could not start the disposable PostgreSQL container: ${start.stderr}`);
  containerStarted = true;

  const deadline = Date.now() + 45_000;
  let ready = false;
  let lastConnectionError;
  while (Date.now() < deadline) {
    try {
      if (runPsql("select 1;", "athleat-race-readiness") === "1") {
        ready = true;
        break;
      }
    } catch (error) {
      lastConnectionError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (!ready) {
    const reason = lastConnectionError?.message ?? "readiness query did not return 1";
    throw new Error(
      `The disposable PostgreSQL container did not accept a SQL connection: ${reason}`,
    );
  }

  const owner = "00000000-0000-4000-8000-000000000101";
  const cascadeOwner = "00000000-0000-4000-8000-000000000102";
  const workouts = [
    "00000000-0000-4000-8000-000000000201",
    "00000000-0000-4000-8000-000000000202",
    "00000000-0000-4000-8000-000000000203",
    "00000000-0000-4000-8000-000000000204",
    "00000000-0000-4000-8000-000000000205",
  ];
  const exercises = [
    "00000000-0000-4000-8000-000000000301",
    "00000000-0000-4000-8000-000000000302",
    "00000000-0000-4000-8000-000000000303",
    "00000000-0000-4000-8000-000000000304",
    "00000000-0000-4000-8000-000000000305",
  ];
  const sets = [
    "00000000-0000-4000-8000-000000000401",
    "00000000-0000-4000-8000-000000000402",
    "00000000-0000-4000-8000-000000000403",
    "00000000-0000-4000-8000-000000000404",
    "00000000-0000-4000-8000-000000000405",
    "00000000-0000-4000-8000-000000000406",
    "00000000-0000-4000-8000-000000000407",
  ];

  runPsql(`
    create schema auth;
    create table auth.users (id uuid primary key);
    create table public.workouts (
      id uuid not null,
      user_id uuid not null references auth.users (id) on delete cascade,
      status text not null check (status in ('in_progress', 'completed')),
      primary key (id, user_id)
    );
    create table public.workout_exercises (
      id uuid not null,
      user_id uuid not null,
      workout_id uuid not null,
      primary key (id, user_id),
      foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade
    );
    create table public.workout_sets (
      id uuid primary key,
      user_id uuid not null references auth.users (id) on delete cascade,
      workout_exercise_id uuid not null,
      set_number integer not null,
      repetitions integer not null,
      unique (workout_exercise_id, set_number),
      foreign key (workout_exercise_id, user_id) references public.workout_exercises (id, user_id) on delete cascade
    );
    insert into auth.users (id) values ('${owner}'), ('${cascadeOwner}');
    insert into public.workouts (id, user_id, status) values
      ('${workouts[0]}', '${owner}', 'in_progress'),
      ('${workouts[1]}', '${owner}', 'in_progress'),
      ('${workouts[2]}', '${owner}', 'in_progress'),
      ('${workouts[3]}', '${owner}', 'in_progress'),
      ('${workouts[4]}', '${cascadeOwner}', 'completed');
    insert into public.workout_exercises (id, user_id, workout_id) values
      ('${exercises[0]}', '${owner}', '${workouts[0]}'),
      ('${exercises[1]}', '${owner}', '${workouts[1]}'),
      ('${exercises[2]}', '${owner}', '${workouts[2]}'),
      ('${exercises[3]}', '${owner}', '${workouts[3]}'),
      ('${exercises[4]}', '${cascadeOwner}', '${workouts[4]}');
    insert into public.workout_sets (id, user_id, workout_exercise_id, set_number, repetitions) values
      ('${sets[0]}', '${owner}', '${exercises[0]}', 1, 9),
      ('${sets[1]}', '${owner}', '${exercises[0]}', 2, 8),
      ('${sets[2]}', '${owner}', '${exercises[1]}', 1, 8),
      ('${sets[3]}', '${owner}', '${exercises[3]}', 1, 8),
      ('${sets[4]}', '${cascadeOwner}', '${exercises[4]}', 1, 8);
  `);

  const updateRaceMigration = await readFile("supabase/migrations/20261230110000_protect_completed_workout_set_races.sql", "utf8");
  const insertRaceMigration = await readFile("supabase/migrations/20261230120000_protect_workout_set_insert_races.sql", "utf8");
  const exerciseRaceMigration = await readFile("supabase/migrations/20270101030000_protect_workout_exercise_completion_races.sql", "utf8");
  const routineVersionMigration = await readFile("supabase/migrations/20270101010000_guard_stale_workout_routine_saves.sql", "utf8");
  runPsql(updateRaceMigration);
  runPsql(exerciseRaceMigration);
  runPsql(`create trigger keep_completed_workout_recorded_before_write before update or delete on public.workout_sets for each row execute function public.keep_completed_workout_recorded();`);

  runPsql(`update public.workout_sets set repetitions = 10 where id = '${sets[0]}'; delete from public.workout_sets where id = '${sets[1]}';`);
  if (runPsql(`select repetitions from public.workout_sets where id = '${sets[0]}';`) !== "10") {
    throw new Error("An active workout set update did not persist.");
  }
  if (runPsql(`select count(*) from public.workout_sets where id = '${sets[1]}';`) !== "0") {
    throw new Error("An active workout set delete did not persist.");
  }

  await rejectMutationAfterCompletion({
    label: "update",
    workoutId: workouts[0],
    userId: owner,
    mutationSql: `update public.workout_sets set repetitions = 11 where id = '${sets[0]}';`,
  });
  if (runPsql(`select repetitions from public.workout_sets where id = '${sets[0]}';`) !== "10") {
    throw new Error("The rejected update changed the completed workout set.");
  }

  await rejectMutationAfterCompletion({
    label: "delete",
    workoutId: workouts[1],
    userId: owner,
    mutationSql: `delete from public.workout_sets where id = '${sets[2]}';`,
  });
  if (runPsql(`select count(*) from public.workout_sets where id = '${sets[2]}';`) !== "1") {
    throw new Error("The rejected delete removed a completed workout set.");
  }

  runPsql(insertRaceMigration);
  runPsql(`insert into public.workout_sets (id, user_id, workout_exercise_id, set_number, repetitions) values ('${sets[5]}', '${owner}', '${exercises[3]}', 2, 8);`);
  await rejectMutationAfterCompletion({
    label: "insert",
    workoutId: workouts[2],
    userId: owner,
    mutationSql: `insert into public.workout_sets (id, user_id, workout_exercise_id, set_number, repetitions) values ('${sets[6]}', '${owner}', '${exercises[2]}', 1, 8);`,
  });
  if (runPsql(`select count(*) from public.workout_sets where id = '${sets[6]}';`) !== "0") {
    throw new Error("The rejected insert added a set to a completed workout.");
  }

  await rejectMutationAfterCompletion({
    label: "exercise-delete",
    workoutId: workouts[3],
    userId: owner,
    mutationSql: `delete from public.workout_exercises where id = '${exercises[3]}' and user_id = '${owner}';`,
    expectedError: "Workout exercises can only be changed during an active workout",
  });
  if (runPsql(`select count(*) from public.workout_exercises where id = '${exercises[3]}';`) !== "1"
      || runPsql(`select count(*) from public.workout_sets where workout_exercise_id = '${exercises[3]}';`) !== "2") {
    throw new Error("The rejected stale exercise delete removed an exercise or its set.");
  }

  const routineId = "00000000-0000-4000-8000-000000000501";
  const oldLibraryId = "00000000-0000-4000-8000-000000000502";
  const newLibraryId = "00000000-0000-4000-8000-000000000503";
  const expectedUpdatedAt = "2026-12-05T06:00:00.012345+00:00";
  runPsql(`
    create role anon;
    create role authenticated;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table public.workout_routines (
      id uuid primary key,
      user_id uuid not null,
      name text not null,
      updated_at timestamptz not null,
      unique (id, user_id)
    );
    create table public.workout_routine_exercises (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null,
      routine_id uuid not null,
      exercise_library_id uuid,
      custom_exercise_id uuid,
      position integer not null,
      set_count integer not null,
      repetitions integer not null,
      load_lb numeric(10, 3),
      rest_seconds integer not null,
      foreign key (routine_id, user_id) references public.workout_routines (id, user_id) on delete cascade
    );
    create function public.set_updated_at() returns trigger language plpgsql as $$
    begin new.updated_at = clock_timestamp(); return new; end;
    $$;
    create trigger set_workout_routines_updated_at before update on public.workout_routines
      for each row execute function public.set_updated_at();
    create function public.save_workout_routine(uuid, text, jsonb)
      returns uuid language sql as $$ select null::uuid $$;
    insert into public.workout_routines (id, user_id, name, updated_at)
      values ('${routineId}', '${owner}', 'Draft routine', '${expectedUpdatedAt}');
    insert into public.workout_routine_exercises (
      user_id, routine_id, exercise_library_id, position, set_count, repetitions, load_lb, rest_seconds
    ) values ('${owner}', '${routineId}', '${oldLibraryId}', 1, 3, 5, 110.231, 120);
  `);
  runPsql(routineVersionMigration);
  const runRoutinePsql = (sql) => runPsql(
    `select pg_catalog.set_config('request.jwt.claim.sub', '${owner}', false); ${sql}`,
    "athleat-routine-fixture",
  );
  const plan = JSON.stringify([{
    libraryId: newLibraryId,
    customId: null,
    setCount: 4,
    repetitions: 6,
    loadLb: 125.5,
    restSeconds: 90,
  }]).replaceAll("'", "''");
  const savedRoutineId = runRoutinePsql(
    `select public.save_workout_routine('${routineId}', 'Latest routine', '${plan}'::jsonb, '${expectedUpdatedAt}'::timestamptz);`,
  ).split("\n").at(-1);
  if (savedRoutineId !== routineId) {
    throw new Error("A routine edit with its displayed version did not save.");
  }

  let staleRoutineError = "";
  try {
    runRoutinePsql(
      `select public.save_workout_routine('${routineId}', 'Stale routine', '${plan}'::jsonb, '${expectedUpdatedAt}'::timestamptz);`,
    );
  } catch (error) {
    staleRoutineError = error instanceof Error ? error.message : String(error);
  }
  if (!staleRoutineError.includes("Routine changed in another session")) {
    throw new Error(`The stale routine edit did not return its conflict: ${staleRoutineError}`);
  }
  const routineAfterConflict = runPsql(`
    select routine.name || ':' || exercise.exercise_library_id::text
    from public.workout_routines routine
    join public.workout_routine_exercises exercise on exercise.routine_id = routine.id
    where routine.id = '${routineId}';
  `);
  if (routineAfterConflict !== `Latest routine:${newLibraryId}`) {
    throw new Error("The rejected stale routine edit changed the current routine or its exercise plan.");
  }

  const favoriteVersionMigration = await readFile("supabase/migrations/20270101020000_guard_stale_food_favorite_updates.sql", "utf8");
  runPsql(`
    create table public.food_favorites (
      user_id uuid not null references auth.users (id) on delete cascade,
      provider text not null,
      provider_id text not null,
      food_item_id uuid,
      name text not null,
      quantity numeric(12, 3) not null,
      quantity_unit text not null,
      created_at timestamptz not null default now(),
      primary key (user_id, provider, provider_id)
    );
    insert into public.food_favorites (user_id, provider, provider_id, name, quantity, quantity_unit)
      values ('${owner}', 'local', 'fnri-pork-adobo', 'Pork adobo', 1, 'serving');
  `);
  runPsql(favoriteVersionMigration);
  const oldFavoriteVersion = runPsql(`select updated_at::text from public.food_favorites where user_id = '${owner}' and provider = 'local' and provider_id = 'fnri-pork-adobo';`);
  const favoriteRow = `${owner}:local:fnri-pork-adobo`;
  if (runPsql(`update public.food_favorites set name = 'Updated adobo', quantity = 2 where user_id = '${owner}' and provider = 'local' and provider_id = 'fnri-pork-adobo' and updated_at = '${oldFavoriteVersion}' returning user_id || ':' || provider || ':' || provider_id;`) !== favoriteRow) {
    throw new Error("A current-version favorite update did not persist.");
  }
  if (runPsql(`update public.food_favorites set name = 'Stale adobo', quantity = 3 where user_id = '${owner}' and provider = 'local' and provider_id = 'fnri-pork-adobo' and updated_at = '${oldFavoriteVersion}' returning provider_id;`) !== "") {
    throw new Error("A stale favorite update unexpectedly matched the current version.");
  }
  if (runPsql(`select name || ':' || quantity::text from public.food_favorites where user_id = '${owner}' and provider = 'local' and provider_id = 'fnri-pork-adobo';`) !== "Updated adobo:2.000") {
    throw new Error("The rejected stale favorite update changed the latest portion.");
  }

  runPsql(`delete from auth.users where id = '${cascadeOwner}';`);
  if (runPsql(`select count(*) from public.workout_sets where user_id = '${cascadeOwner}';`) !== "0") {
    throw new Error("Deleting a synthetic account did not cascade through workout sets.");
  }

  console.log("PASS PostgreSQL workout exercise/set completion races, routine and favorite version guards, and synthetic account cascade");
} finally {
  if (containerStarted) docker(["rm", "--force", containerName]);
}
