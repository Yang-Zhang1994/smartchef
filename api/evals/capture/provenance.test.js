import { describe, expect, it } from "vitest";
import { reportProvenance } from "./provenance.js";

describe("reportProvenance", () => {
  it("records a clean commit", () => {
    const run = (cmd) => (cmd.startsWith("git status") ? "" : "abc1234");
    expect(reportProvenance(run)).toEqual({ commit: "abc1234", dirty: false });
  });

  it("flags uncommitted changes in the code or fixtures that produce the numbers", () => {
    const run = (cmd) => (cmd.startsWith("git status") ? " M api/src/lib/capture/parser.js\n" : "abc1234");
    expect(reportProvenance(run)).toEqual({ commit: "abc1234-dirty", dirty: true });
  });

  it("ignores changes to the reports themselves", () => {
    const run = (cmd) => (cmd.startsWith("git status") ? " M docs/evals/capture-parser-2026-12-10.md\n" : "abc1234");
    expect(reportProvenance(run).dirty).toBe(false);
  });

  it("falls back to unknown outside git", () => {
    const run = () => {
      throw new Error("not a git repository");
    };
    expect(reportProvenance(run)).toEqual({ commit: "unknown", dirty: true });
  });
});
