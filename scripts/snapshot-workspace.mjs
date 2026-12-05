import { constants } from "node:fs";
import { copyFile, lstat, mkdir, readdir, realpath, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const [requested, ...extra] = process.argv.slice(2);
if (!requested || extra.length || !isAbsolute(requested)) {
  throw new Error("Usage: node scripts/snapshot-workspace.mjs <new absolute backup directory>");
}

const workspace = await realpath(fileURLToPath(new URL("../", import.meta.url)));
const target = resolve(requested);
const destination = join(await realpath(dirname(target)), basename(target));

function contains(root, path) {
  const difference = relative(root, path);
  return difference === "" || (difference !== ".." && !difference.startsWith(`..${sep}`) && !isAbsolute(difference));
}

if (contains(workspace, destination) || contains(destination, workspace)) {
  throw new Error("The backup directory must be separate from the workspace.");
}

const entries = [
  "src", "public", "supabase/migrations", "docs", "tests", "scripts", "package.json", "package-lock.json",
  "AGENTS.md", "README.md", "PROJECT_BLUEPRINT.md", ".gitignore", "next.config.ts", "tsconfig.json",
  "eslint.config.mjs", "vitest.config.mts", "postcss.config.mjs", "components.json",
];
const excluded = /^(?:\.env(?:\..*)?|\.git|\.codex|\.agents|\.aws|\.next|node_modules|coverage|test-results|playwright-report|\.auth|\.temp|\.branches|.*\.(?:pem|key|p12|pfx))$/i;
const files = [];

async function inventory(path) {
  const name = basename(path);
  if (excluded.test(name)) return;
  const source = join(workspace, path);
  const stats = await lstat(source).catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (!stats || stats.isSymbolicLink()) return;
  const canonicalSource = await realpath(source);
  if (!contains(workspace, canonicalSource)) return;
  if (stats.isDirectory()) {
    for (const child of await readdir(source)) await inventory(join(path, child));
  } else if (stats.isFile()) {
    files.push(path);
  }
}

for (const entry of entries) await inventory(entry);
await mkdir(destination); // An existing destination is an error.
for (const path of files) {
  const output = join(destination, path);
  await mkdir(dirname(output), { recursive: true });
  await copyFile(join(workspace, path), output, constants.COPYFILE_EXCL);
}
await writeFile(join(destination, "BACKUP_MANIFEST.txt"), files.sort().join("\n") + "\n", { flag: "wx" });
console.log(`Saved ${files.length} allowlisted workspace files and a path manifest in the new backup directory.`);
