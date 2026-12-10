import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler.js";

/**
 * In-memory counters for demo; see docs/analytics-summary.json for published aggregate.
 * capture_* events also keep draftId/source so /summary can show the capture funnel and
 * how often users had to correct an extracted draft. Everything resets on restart.
 */
export function createAnalyticsRouter() {
  const router = Router();
  const counts = new Map();
  const editedDrafts = new Set();
  const capture = { started: 0, extracted: 0, saved: 0, discarded: 0, savedWithEdits: 0, bySource: {} };

  function recordCapture(name, props) {
    const draftId = typeof props?.draftId === "string" ? props.draftId : null;
    if (name === "capture_started") capture.started += 1;
    if (name === "capture_extracted") {
      capture.extracted += 1;
      const source = typeof props?.source === "string" ? props.source : "unknown";
      capture.bySource[source] = (capture.bySource[source] || 0) + 1;
    }
    if (name === "capture_field_edited" && draftId) {
      if (editedDrafts.size > 10000) editedDrafts.clear();
      editedDrafts.add(draftId);
    }
    if (name === "capture_saved") {
      capture.saved += 1;
      if (draftId && editedDrafts.has(draftId)) capture.savedWithEdits += 1;
    }
    if (name === "capture_discarded") capture.discarded += 1;
  }

  router.post(
    "/event",
    asyncHandler(async (req, res) => {
      const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
      if (!name) return res.status(400).json({ error: "name is required" });
      counts.set(name, (counts.get(name) || 0) + 1);
      if (name.startsWith("capture_")) recordCapture(name, req.body?.props);
      return res.status(204).end();
    })
  );

  router.get(
    "/summary",
    asyncHandler(async (_req, res) => {
      const obj = Object.fromEntries(counts.entries());
      return res.json({
        live: obj,
        capture: {
          ...capture,
          bySource: { ...capture.bySource },
          correctionRate: capture.saved ? capture.savedWithEdits / capture.saved : null,
        },
      });
    })
  );

  return router;
}

export default createAnalyticsRouter();
