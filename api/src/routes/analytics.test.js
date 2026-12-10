import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createAnalyticsRouter } from "./analytics.js";

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/analytics", createAnalyticsRouter());
  return app;
}

async function send(app, name, props) {
  const res = await request(app).post("/api/analytics/event").send({ name, props });
  expect(res.status).toBe(204);
}

describe("analytics summary", () => {
  it("keeps the plain live counters", async () => {
    const app = makeApp();
    await send(app, "recipe_view", { recipeId: 1 });
    await send(app, "recipe_view", { recipeId: 2 });
    const res = await request(app).get("/api/analytics/summary");
    expect(res.body.live.recipe_view).toBe(2);
  });

  it("builds the capture funnel and correction rate per draft", async () => {
    const app = makeApp();
    // draft a: extracted by the LLM, edited twice, saved
    await send(app, "capture_started", { draftId: "a" });
    await send(app, "capture_extracted", { draftId: "a", source: "llm-text" });
    await send(app, "capture_field_edited", { draftId: "a", field: "title" });
    await send(app, "capture_field_edited", { draftId: "a", field: "ingredients" });
    await send(app, "capture_saved", { draftId: "a", editedFieldCount: 2 });
    // draft b: parser, saved without edits
    await send(app, "capture_started", { draftId: "b" });
    await send(app, "capture_extracted", { draftId: "b", source: "parser" });
    await send(app, "capture_saved", { draftId: "b", editedFieldCount: 0 });
    // draft c: discarded
    await send(app, "capture_started", { draftId: "c" });
    await send(app, "capture_extracted", { draftId: "c", source: "llm-text" });
    await send(app, "capture_discarded", { draftId: "c" });

    const { body } = await request(app).get("/api/analytics/summary");
    expect(body.capture).toEqual({
      started: 3,
      extracted: 3,
      saved: 2,
      discarded: 1,
      savedWithEdits: 1,
      correctionRate: 0.5,
      bySource: { "llm-text": 2, parser: 1 },
    });
  });

  it("reports a null correction rate before anything is saved", async () => {
    const { body } = await request(makeApp()).get("/api/analytics/summary");
    expect(body.capture.correctionRate).toBeNull();
    expect(body.capture.saved).toBe(0);
  });

  it("still rejects events without a name", async () => {
    const res = await request(makeApp()).post("/api/analytics/event").send({ props: {} });
    expect(res.status).toBe(400);
  });
});
