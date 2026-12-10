/**
 * Which code produced an eval report. A report is only citable when it comes from a clean commit:
 * uncommitted changes anywhere except docs/evals/ (the reports themselves) mark it dirty.
 */
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const defaultRun = (cmd) => execSync(cmd, { cwd: repoDir, stdio: ["ignore", "pipe", "ignore"] }).toString();

/** @param {(cmd: string) => string} [run] @returns {{ commit: string, dirty: boolean }} */
export function reportProvenance(run = defaultRun) {
  try {
    const commit = run("git rev-parse --short HEAD").trim();
    const changed = run("git status --porcelain")
      .split("\n")
      .map((l) => l.slice(3).trim())
      .filter((f) => f && !f.startsWith("docs/evals/"));
    const dirty = changed.length > 0;
    return { commit: dirty ? `${commit}-dirty` : commit, dirty };
  } catch {
    return { commit: "unknown", dirty: true };
  }
}
