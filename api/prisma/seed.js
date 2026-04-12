import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const MARKER_TITLE = "Demo: SmartChef seed bundle";

/** Demo-only accounts — change passwords in production if you keep these users. */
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

async function main() {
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

  const salt = await prisma.ingredient.upsert({
    where: { name: "Salt" },
    update: {},
    create: { name: "Salt" },
  });
  const pepper = await prisma.ingredient.upsert({
    where: { name: "Black pepper" },
    update: {},
    create: { name: "Black pepper" },
  });
  const oil = await prisma.ingredient.upsert({
    where: { name: "Olive oil" },
    update: {},
    create: { name: "Olive oil" },
  });

  const existingMarker = await prisma.recipe.findFirst({
    where: { title: MARKER_TITLE },
  });
  if (existingMarker) {
    console.log("Seed recipes already exist; skipped re-inserting demos.");
    console.log("\nDemo logins (dev / demo only):");
    console.log(`  Admin  ${SEED_ADMIN.email} / ${SEED_ADMIN.password}`);
    console.log(`  User   ${SEED_USER.email} / ${SEED_USER.password}`);
    return;
  }

  await prisma.recipe.create({
    data: {
      title: MARKER_TITLE,
      instructions:
        "This recipe marks seeded data. You can delete it after verifying your deploy.\n\n1. Open the app.\n2. Log in as seed users below.",
      authorId: admin.id,
      ingredients: {
        create: [{ ingredientId: salt.id, amount: "1 pinch" }],
      },
    },
  });

  await prisma.recipe.create({
    data: {
      title: "Demo: Simple tomato salad",
      instructions:
        "1. Slice tomatoes.\n2. Drizzle olive oil, add salt and pepper.\n3. Serve at room temperature.",
      authorId: cook.id,
      ingredients: {
        create: [
          { ingredientId: oil.id, amount: "2 tbsp" },
          { ingredientId: salt.id, amount: "1/2 tsp" },
          { ingredientId: pepper.id, amount: "1/4 tsp" },
        ],
      },
    },
  });

  await prisma.recipe.create({
    data: {
      title: "Demo: Admin quick soup",
      instructions: "1. Simmer water.\n2. Season with salt to taste.\n3. Optional: add pepper before serving.",
      authorId: admin.id,
      ingredients: {
        create: [
          { ingredientId: salt.id, amount: "1 tsp" },
          { ingredientId: pepper.id, amount: "few grinds" },
        ],
      },
    },
  });

  console.log("Seed completed: admin + user, 3 ingredients, 3 recipes.");
  console.log("\nDemo logins (dev / demo only — do not use real passwords in production):");
  console.log(`  Admin  ${SEED_ADMIN.email} / ${SEED_ADMIN.password}`);
  console.log(`  User   ${SEED_USER.email} / ${SEED_USER.password}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
