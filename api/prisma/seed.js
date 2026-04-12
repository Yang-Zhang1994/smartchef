import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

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

/** 63 pantry items (≥50). Each name is unique (`Ingredient.name` is `@unique`). */
const INGREDIENT_NAMES = [
  "Salt",
  "Black pepper",
  "Olive oil",
  "Butter",
  "Garlic",
  "Yellow onion",
  "Shallot",
  "Ginger",
  "Tomato",
  "Carrot",
  "Celery",
  "Bell pepper",
  "Mushroom",
  "Spinach",
  "Kale",
  "Broccoli",
  "Zucchini",
  "Potato",
  "Sweet potato",
  "Corn kernels",
  "Green peas",
  "Green beans",
  "Chickpeas",
  "Black beans",
  "Red lentils",
  "Rice",
  "Pasta",
  "Quinoa",
  "All-purpose flour",
  "Granulated sugar",
  "Brown sugar",
  "Baking powder",
  "Eggs",
  "Milk",
  "Heavy cream",
  "Plain yogurt",
  "Cheddar cheese",
  "Parmesan cheese",
  "Chicken breast",
  "Ground beef",
  "Bacon",
  "Tofu",
  "Shrimp",
  "Salmon fillet",
  "Lemon",
  "Lime",
  "Fresh parsley",
  "Fresh cilantro",
  "Fresh basil",
  "Dried oregano",
  "Dried thyme",
  "Bay leaf",
  "Paprika",
  "Ground cumin",
  "Cinnamon",
  "Soy sauce",
  "Worcestershire sauce",
  "Honey",
  "Apple cider vinegar",
  "Vegetable stock",
  "Coconut milk",
  "Sesame oil",
  "Hot sauce",
];

const AMOUNTS = ["1 tsp", "1 tbsp", "1/2 cup", "1 cup", "2 cloves", "200 g", "1 pinch", "3 tbsp"];

/** Real-style dish names (30). Idempotent seed skips titles that already exist. */
const RECIPE_TITLES = [
  "Classic Margherita Pizza",
  "Chicken Tikka Masala",
  "Beef Tacos with Fresh Salsa",
  "Greek Salad with Feta",
  "Tomato Basil Soup",
  "Garlic Butter Shrimp",
  "Vegetable Stir-Fry",
  "Creamy Mushroom Risotto",
  "Baked Salmon with Lemon",
  "Spaghetti Carbonara",
  "Thai Green Curry with Vegetables",
  "French Onion Soup",
  "Huevos Rancheros",
  "Caprese Salad",
  "Beef and Broccoli",
  "Homestyle Chicken Noodle Soup",
  "Ratatouille",
  "Crispy Fish Tacos",
  "Spinach and Ricotta Lasagna",
  "Pork Chops with Apple Pan Sauce",
  "Minestrone",
  "Shrimp Pad Thai",
  "Shepherd's Pie",
  "Falafel Rice Bowls",
  "Chicken Caesar Wrap",
  "Stuffed Bell Peppers",
  "Miso-Glazed Eggplant",
  "Korean Bibimbap Bowl",
  "New England Clam Chowder",
  "Grilled Chicken Banh Mi",
];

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

  await prisma.ingredient.createMany({
    data: INGREDIENT_NAMES.map((name) => ({ name })),
    skipDuplicates: true,
  });

  const existingTitles = await prisma.recipe.findMany({
    where: { title: { in: RECIPE_TITLES } },
    select: { title: true },
  });
  const seenTitles = new Set(existingTitles.map((r) => r.title));
  const allBulkRecipesPresent = RECIPE_TITLES.every((t) => seenTitles.has(t));

  const ingredients = await prisma.ingredient.findMany({ orderBy: { id: "asc" } });
  if (ingredients.length < 3) {
    throw new Error("Need at least 3 ingredients before creating recipes.");
  }

  if (allBulkRecipesPresent) {
    const ingCount = await prisma.ingredient.count();
    const recCount = await prisma.recipe.count();
    console.log(`Seed skip: bulk data already present (${ingCount} ingredients, ${recCount} recipes).`);
    printLogins();
    return;
  }

  const n = ingredients.length;

  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < RECIPE_TITLES.length; i += 1) {
      const title = RECIPE_TITLES[i];
      if (seenTitles.has(title)) continue;

      const idx = i + 1;
      const authorId = idx % 2 === 1 ? cook.id : admin.id;
      const a = ingredients[(idx * 3) % n];
      const b = ingredients[(idx * 3 + 5) % n];
      const c = ingredients[(idx * 3 + 11) % n];
      const d = ingredients[(idx * 3 + 17) % n];
      const picks =
        a.id === b.id || a.id === c.id || b.id === c.id
          ? [ingredients[idx % n], ingredients[(idx + 1) % n], ingredients[(idx + 2) % n]]
          : [a, b, c];
      const fourth = picks.every((p) => p.id !== d.id) ? d : ingredients[(idx * 7 + 19) % n];
      const lineUp = [...new Map([...picks, fourth].map((x) => [x.id, x])).values()].slice(0, 4);

      await tx.recipe.create({
        data: {
          title,
          instructions: [
            `${title}: prep ${lineUp.map((x) => x.name).join(", ")}.`,
            "Cook over medium heat until flavors come together; stir often where needed.",
            "Finish with salt and pepper, a squeeze of citrus if it fits, and serve hot.",
          ].join("\n"),
          authorId,
          ingredients: {
            create: lineUp.map((ing, j) => ({
              ingredientId: ing.id,
              amount: AMOUNTS[j % AMOUNTS.length],
            })),
          },
        },
      });
    }
  });

  const ingCount = await prisma.ingredient.count();
  const recCount = await prisma.recipe.count();
  console.log(`Seed done: users (admin + cook), ${ingCount} ingredients, ${recCount} recipes.`);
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
