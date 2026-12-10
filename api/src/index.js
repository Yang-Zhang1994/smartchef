import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { prisma } from "./lib/prisma.js";
import authRoutes from "./routes/auth.js";
import recipeRoutes from "./routes/recipes.js";
import ingredientRoutes from "./routes/ingredients.js";
import adminRoutes from "./routes/admin.js";
import spoonacularRoutes from "./routes/spoonacular.js";
import assistantRoutes from "./routes/assistant.js";
import analyticsRoutes from "./routes/analytics.js";
import captureRoutes, { captureEnabled } from "./routes/capture.js";

const app = express();
const port = Number(process.env.PORT) || 4000;
const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(
  cors({
    origin: clientOrigin,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

const pingHandler = (_req, res) => res.json({ pong: true });
app.get("/ping", pingHandler);
app.get("/api/ping", pingHandler);

async function healthHandler(_req, res) {
  try {
    const recipes = await prisma.recipe.count();
    res.json({ ok: true, recipes });
  } catch (err) {
    console.error("health check failed", err);
    res.status(503).json({ ok: false, error: "Database unavailable" });
  }
}

app.get("/health", healthHandler);
app.get("/api/health", healthHandler);

app.use(authRoutes);
app.use("/api", authRoutes);
app.use("/api/recipes", recipeRoutes);
app.use("/api/ingredients", ingredientRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/external/spoonacular", spoonacularRoutes);
app.use("/api/assistant", assistantRoutes);
app.use("/api/analytics", analyticsRoutes);
if (captureEnabled()) app.use("/api/capture", captureRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  const code = err?.code;
  if (code === "P1001" || code === "P1002" || code === "P1017") {
    return res.status(503).json({ error: "Database unavailable" });
  }
  res.status(500).json({ error: "Internal server error" });
});

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
  console.log(`CORS origin: ${clientOrigin}`);
});
