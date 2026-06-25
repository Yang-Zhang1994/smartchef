import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { AMOUNTS, PANTRY_INGREDIENTS, RECIPES } from "./seed-recipes-data.js";

const prisma = new PrismaClient();

const SEED_ADMIN = {
  email: "admin@seed.smartchef.local",
  username: "Seed Admin",
  password: "SeedAdmin!99",
  role: "admin",
};

const SEED_USER = {
  email: "cook@seed.smartchef.local",
  username: "Seed Cook",
  password: "SeedCook!99",
  role: "user",
};

function validateRecipeData() {
  const pantry = new Set(PANTRY_INGREDIENTS);
  for (const recipe of RECIPES) {
    for (const name of recipe.ingredients) {
      if (!pantry.has(name)) {
        throw new Error(`Recipe "${recipe.title}" references unknown ingredient: ${name}`);
      }
    }
  }
}

async function main() {
  validateRecipeData();

  const admin = await prisma.user.upsert({
    where: { email: SEED_ADMIN.email },
    update: {},
    create: {
      email: SEED_ADMIN.email,
      username: SEED_ADMIN.username,
      password: await bcrypt.hash(SEED_ADMIN.password, 10),
      role: SEED_ADMIN.role,
    },
  });

  const cook = await prisma.user.upsert({
    where: { email: SEED_USER.email },
    update: {},
    create: {
      email: SEED_USER.email,
      username: SEED_USER.username,
      password: await bcrypt.hash(SEED_USER.password, 10),
      role: SEED_USER.role,
    },
  });

  await prisma.ingredient.createMany({
    data: PANTRY_INGREDIENTS.map((name) => ({ name })),
    skipDuplicates: true,
  });

  const forceRecipes = process.env.SEED_FORCE_RECIPES === "1";
  if (forceRecipes) {
    const deleted = await prisma.recipe.deleteMany();
    console.log(`SEED_FORCE_RECIPES: removed ${deleted.count} recipes (ingredients kept).`);
  }

  const existingTitles = await prisma.recipe.findMany({
    where: { title: { in: RECIPES.map((r) => r.title) } },
    select: { title: true },
  });
  const seenTitles = new Set(existingTitles.map((r) => r.title));
  const allPresent = RECIPES.every((r) => seenTitles.has(r.title));

  const byName = new Map(
    (await prisma.ingredient.findMany()).map((ing) => [ing.name, ing])
  );

  if (allPresent && !forceRecipes) {
    const ingCount = await prisma.ingredient.count();
    const recCount = await prisma.recipe.count();
    console.log(`Seed skip: catalog already present (${ingCount} ingredients, ${recCount} recipes).`);
    console.log("To rebuild recipes with updated ingredient links, run: SEED_FORCE_RECIPES=1 npm run db:seed");
    printLogins();
    return;
  }

  let created = 0;
  for (let i = 0; i < RECIPES.length; i += 1) {
    const { title, ingredients: names, instructions } = RECIPES[i];
    if (seenTitles.has(title)) continue;

    const authorId = i % 2 === 0 ? cook.id : admin.id;
    const uniqueNames = [...new Set(names)];

    await prisma.recipe.create({
      data: {
        title,
        instructions,
        authorId,
        ingredients: {
          create: uniqueNames.map((name, j) => ({
            ingredientId: byName.get(name).id,
            amount: AMOUNTS[j % AMOUNTS.length],
          })),
        },
      },
    });
    created += 1;
  }

  const ingCount = await prisma.ingredient.count();
  const recCount = await prisma.recipe.count();
  console.log(`Seed done: users (admin + cook), ${ingCount} ingredients, ${recCount} recipes (${created} new).`);
  printLogins();
}

function printLogins() {
  console.log("\nSign-in (README sample accounts):");
  console.log(`  Admin   ${SEED_ADMIN.email} / ${SEED_ADMIN.password}`);
  console.log(`  Member  ${SEED_USER.email} / ${SEED_USER.password}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
