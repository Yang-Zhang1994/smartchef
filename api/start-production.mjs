#!/usr/bin/env node
/**
 * Production boot: migrate schema, seed when empty, then start API.
 * Used by Render (see render.yaml).
 */
import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { withProductionDefaults } from "./src/productionEnv.js";

function ensureSslMode(url) {
  if (!url || url.includes("sslmode=")) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}sslmode=require`;
}

async function main() {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    console.error("DATABASE_URL is required in production");
    process.exit(1);
  }
  process.env.DATABASE_URL = ensureSslMode(raw);

  console.log("==> prisma migrate deploy");
  execSync("npx prisma migrate deploy", { stdio: "inherit" });

  const prisma = new PrismaClient();
  try {
    const recipeCount = await prisma.recipe.count();
    if (recipeCount === 0) {
      console.log("==> empty database — running seed");
      execSync("node prisma/seed.js", { stdio: "inherit" });
    } else {
      console.log(`==> database ready (${recipeCount} recipes)`);
    }
  } finally {
    await prisma.$disconnect();
  }

  console.log("==> starting API");
  execSync("node src/index.js", { stdio: "inherit", env: withProductionDefaults(process.env) });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
