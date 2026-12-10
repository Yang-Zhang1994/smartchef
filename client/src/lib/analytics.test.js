import { afterEach, describe, expect, it, vi } from "vitest";
import { trackEvent } from "./analytics.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("trackEvent", () => {
  it("posts to the same-origin API during local development when no API base is set", () => {
    vi.stubEnv("VITE_API_BASE_URL", "");
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    trackEvent("capture_started", { draftId: "d1" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/analytics/event");
    expect(JSON.parse(init.body)).toMatchObject({ name: "capture_started", props: { draftId: "d1" } });
  });

  it("posts to the configured API base when one is set", () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test/");
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    trackEvent("recipe_view", { recipeId: 3 });

    expect(fetchMock.mock.calls[0][0]).toBe("https://api.example.test/api/analytics/event");
  });
});
