import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { fetchDisposableSupabase, requireDisposableServiceRole } from "../tests/integration/disposable-supabase.mjs";

const workspace = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
if (args.some((arg) => arg !== "--live") || args.length > 1) {
  throw new Error("Usage: node scripts/verify-release.mjs [--live]");
}
const live = args.includes("--live");

function run(label, executable, args) {
  console.log(`START ${label}`);
  try {
    execFileSync(executable, args, { cwd: workspace, stdio: "inherit" });
    console.log(`PASS ${label}`);
  } catch (error) {
    console.error(`FAIL ${label}${typeof error.status === "number" ? ` (exit ${error.status})` : ""}`);
    throw error;
  }
}

const npmCommand = (script) => {
  if (process.platform === "win32") run(script, "cmd.exe", ["/d", "/c", "npm", "run", script]);
  else run(script, "npm", ["run", script]);
};

if (live) {
  try {
    const { url, key } = requireDisposableServiceRole();
    const response = await fetchDisposableSupabase(`${url}/auth/v1/health`, { headers: { apikey: key } }).catch(() => null);
    if (!response?.ok) throw new Error("Disposable Supabase Auth is unreachable or rejected the local key.");
    await response.body?.cancel();
    console.log("PASS disposable Supabase preflight");
  } catch (error) {
    console.error(`BLOCKED disposable Supabase preflight: ${error.message}`);
    console.log("SKIP local stages in live mode. Run without --live to check the application independently.");
    process.exitCode = 2;
  }
}

if (!process.exitCode) {
  try {
    for (const script of ["lint", "typecheck", "test", "build"]) npmCommand(script);
    run("disposable runner guard tests", process.execPath, ["--test", "tests/integration/disposable-supabase.test.mjs"]);
    run("production HTTP smoke", process.execPath, ["tests/integration/production-http-smoke.mjs"]);
    if (live) run("two-user disposable Supabase", process.execPath, ["tests/integration/supabase-phase03.mjs"]);
    else console.log("SKIP live Supabase (--live not requested)");
  } catch {
    process.exitCode = 1;
  }
}
console.log("SKIP authenticated browser and external providers (separate release gates)");
