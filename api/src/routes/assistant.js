import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import {
  createMockChat,
  createOpenAIChat,
  runRecipeAssistant,
} from "../lib/recipeAssistant.js";
import { createPrismaRecipeToolDeps } from "../lib/recipeTools.js";
import { resolveCaller } from "../middleware/auth.js";

const router = Router();

function resolveChat() {
  const mode = String(process.env.ASSISTANT_MODE || "").toLowerCase();
  const apiKey = process.env.OPENAI_API_KEY?.trim();

  if (mode === "mock" || (!apiKey && mode !== "openai")) {
    return { chat: createMockChat(), mode: "mock" };
  }
  if (!apiKey) {
    const err = new Error(
      "OPENAI_API_KEY is not configured (set ASSISTANT_MODE=mock for offline demo)"
    );
    err.code = "NOT_CONFIGURED";
    throw err;
  }
  return {
    chat: createOpenAIChat({
      apiKey,
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    }),
    mode: "openai",
  };
}

/**
 * POST /api/assistant/ask
 * Body: { message: string }
 * Runs an LLM tool-calling loop against SmartChef recipe/ingredient tools.
 */
router.post(
  "/ask",
  asyncHandler(async (req, res) => {
    const message = req.body?.message;
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "message is required",
        details: [{ field: "message", message: "Provide a non-empty question" }],
      });
    }

    let resolved;
    try {
      resolved = resolveChat();
    } catch (e) {
      if (e.code === "NOT_CONFIGURED") {
        return res.status(503).json({ error: e.message });
      }
      throw e;
    }

    const caller = await resolveCaller(req);
    try {
      const result = await runRecipeAssistant({
        message,
        chat: resolved.chat,
        toolDeps: createPrismaRecipeToolDeps(prisma),
        caller,
      });
      return res.json({
        answer: result.answer,
        sources: result.sources,
        toolCalls: result.toolCalls.map((c) => ({
          name: c.name,
          arguments: c.arguments,
          ok: c.result?.ok !== false,
          recipeCount: Array.isArray(c.result?.recipes) ? c.result.recipes.length : 0,
        })),
        mode: resolved.mode,
        role: caller.role,
      });
    } catch (e) {
      if (e.code === "BAD_REQUEST") {
        return res.status(400).json({ error: e.message });
      }
      if (e.code === "LLM_ERROR") {
        return res.status(502).json({ error: e.message });
      }
      throw e;
    }
  })
);

export default router;
