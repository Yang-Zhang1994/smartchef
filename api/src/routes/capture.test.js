import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { captureEnabled, createCaptureRouter, resolveLLMConfig } from "./capture.js";

const PDF = Buffer.from("%PDF-1.7 fake bytes");

const RESULT = {
  draft: { title: "Garlic Rice", instructions: "Cook.", ingredients: [{ name: "garlic", amount: "2 cloves", ingredientId: 7, matched: true }] },
  source: "llm-text",
  attempts: [{ stage: "llm-text", outcome: "ok", ms: 12 }],
  warnings: [],
};

function fakeAuth(req, res, next) {
  const user = req.get("x-test-user");
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  req.userId = Number(user);
  next();
}

function makeApp({ runPipeline = vi.fn(async () => RESULT), llmConfig = { enabled: true }, now = () => Date.UTC(2026, 11, 9, 12) } = {}) {
  const app = express();
  app.use(
    "/api/capture",
    createCaptureRouter({
      runPipeline,
      loadCatalog: async () => [{ id: 7, name: "Garlic" }],
      resolveLLMConfig: () => llmConfig,
      requireAuth: fakeAuth,
      now,
      dailyLimit: 3,
    })
  );
  return { app, runPipeline };
}

describe("POST /api/capture/extract", () => {
  it("requires sign-in", async () => {
    const { app } = makeApp();
    const res = await request(app).post("/api/capture/extract").attach("file", PDF, "r.pdf");
    expect(res.status).toBe(401);
  });

  it("returns 400 when no file is attached", async () => {
    const { app } = makeApp();
    const res = await request(app).post("/api/capture/extract").set("x-test-user", "1");
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/file/i);
  });

  it("returns 400 for an empty file", async () => {
    const { app } = makeApp();
    const res = await request(app).post("/api/capture/extract").set("x-test-user", "1").attach("file", Buffer.alloc(0), "empty.pdf");
    expect(res.status).toBe(400);
  });

  it("returns 415 for unsupported bytes even with a .pdf name", async () => {
    const { app, runPipeline } = makeApp();
    const res = await request(app).post("/api/capture/extract").set("x-test-user", "1").attach("file", Buffer.from("just text"), "fake.pdf");
    expect(res.status).toBe(415);
    expect(runPipeline).not.toHaveBeenCalled();
  });

  it("returns 413 for files over 8 MB", async () => {
    const { app } = makeApp();
    const big = Buffer.concat([PDF, Buffer.alloc(9 * 1024 * 1024)]);
    const res = await request(app).post("/api/capture/extract").set("x-test-user", "1").attach("file", big, "big.pdf");
    expect(res.status).toBe(413);
  });

  it("returns the draft, source, attempts, warnings and traceId", async () => {
    const { app, runPipeline } = makeApp();
    const res = await request(app).post("/api/capture/extract").set("x-test-user", "1").attach("file", PDF, "r.pdf");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ draft: RESULT.draft, source: "llm-text", attempts: RESULT.attempts, warnings: [] });
    expect(res.body).toHaveProperty("traceId");
    const [buf, opts] = runPipeline.mock.calls[0];
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(opts.catalog).toEqual([{ id: 7, name: "Garlic" }]);
    expect(opts.llm).toEqual({ enabled: true });
  });

  it("limits each user per day and resets the next day", async () => {
    let t = Date.UTC(2026, 11, 9, 12);
    const { app } = makeApp({ now: () => t });
    const send = (user) => request(app).post("/api/capture/extract").set("x-test-user", user).attach("file", PDF, "r.pdf");
    for (let i = 0; i < 3; i++) expect((await send("1")).status).toBe(200);
    expect((await send("1")).status).toBe(429);
    expect((await send("2")).status).toBe(200);
    t = Date.UTC(2026, 11, 10, 1);
    expect((await send("1")).status).toBe(200);
  });

  it("passes llm: null when the LLM stage is disabled", async () => {
    const { app, runPipeline } = makeApp({ llmConfig: null });
    await request(app).post("/api/capture/extract").set("x-test-user", "1").attach("file", PDF, "r.pdf");
    expect(runPipeline.mock.calls[0][1].llm).toBeNull();
  });
});

describe("resolveLLMConfig", () => {
  it("is null in mock mode, without a key, or when disabled", () => {
    expect(resolveLLMConfig({ ASSISTANT_MODE: "mock", OPENAI_API_KEY: "k" })).toBeNull();
    expect(resolveLLMConfig({})).toBeNull();
    expect(resolveLLMConfig({ OPENAI_API_KEY: "k", CAPTURE_LLM_ENABLED: "false" })).toBeNull();
  });

  it("reads model, timeout and fault outside production", () => {
    expect(
      resolveLLMConfig({ OPENAI_API_KEY: " k ", OPENAI_MODEL: "gpt-x", CAPTURE_LLM_TIMEOUT_MS: "2000", CAPTURE_FAULT: "timeout" })
    ).toEqual({ enabled: true, apiKey: "k", model: "gpt-x", timeoutMs: 2000, fault: "timeout" });
    expect(resolveLLMConfig({ OPENAI_API_KEY: "k" })).toEqual({
      enabled: true,
      apiKey: "k",
      model: "gpt-4o-mini",
      timeoutMs: 15000,
      fault: null,
    });
  });

  it("ignores CAPTURE_FAULT in production and unknown fault names", () => {
    expect(resolveLLMConfig({ OPENAI_API_KEY: "k", CAPTURE_FAULT: "timeout", NODE_ENV: "production" }).fault).toBeNull();
    expect(resolveLLMConfig({ OPENAI_API_KEY: "k", CAPTURE_FAULT: "meteor" }).fault).toBeNull();
  });
});

describe("captureEnabled (review I1: public deploy stays off unless opted in)", () => {
  it("is off in production by default and on when explicitly enabled", () => {
    expect(captureEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(captureEnabled({ NODE_ENV: "production", CAPTURE_ENABLED: "true" })).toBe(true);
  });

  it("is on in development unless disabled", () => {
    expect(captureEnabled({})).toBe(true);
    expect(captureEnabled({ CAPTURE_ENABLED: "false" })).toBe(false);
  });
});
