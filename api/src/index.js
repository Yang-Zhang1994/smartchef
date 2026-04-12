import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.js";
import recipeRoutes from "./routes/recipes.js";
import ingredientRoutes from "./routes/ingredients.js";
import adminRoutes from "./routes/admin.js";
import spoonacularRoutes from "./routes/spoonacular.js";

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

app.use(authRoutes);
app.use("/api", authRoutes);
app.use("/api/recipes", recipeRoutes);
app.use("/api/ingredients", ingredientRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/external/spoonacular", spoonacularRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
