import { describe, expect, it } from "vitest";
import { withProductionDefaults } from "./productionEnv.js";
import { captureEnabled } from "./routes/capture.js";

describe("withProductionDefaults", () => {
  it("turns capture off on a production boot even when NODE_ENV is unset", () => {
    const env = withProductionDefaults({ DATABASE_URL: "x" });
    expect(env.CAPTURE_ENABLED).toBe("false");
    expect(captureEnabled(env)).toBe(false);
  });

  it("keeps an explicit opt-in", () => {
    expect(captureEnabled(withProductionDefaults({ CAPTURE_ENABLED: "true" }))).toBe(true);
  });

  it("drops fault injection on a production boot", () => {
    expect(withProductionDefaults({ CAPTURE_FAULT: "timeout" }).CAPTURE_FAULT).toBeUndefined();
  });

  it("leaves other variables, including NODE_ENV, untouched", () => {
    expect(withProductionDefaults({ NODE_ENV: "production", JWT_SECRET: "s" })).toMatchObject({ NODE_ENV: "production", JWT_SECRET: "s" });
    expect(withProductionDefaults({}).NODE_ENV).toBeUndefined();
  });
});
