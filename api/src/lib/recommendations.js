/** Similar recipes by shared ingredient overlap (simple content-based recommendations). */

export async function findSimilarRecipes(prisma, recipeId, limit = 5) {
  const id = Number.parseInt(String(recipeId), 10);
  if (!Number.isFinite(id) || id < 1) {
    return { recipes: [], baseRecipeId: id };
  }

  const base = await prisma.recipe.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      ingredients: { select: { ingredientId: true } },
    },
  });
  if (!base) return { recipes: [], baseRecipeId: id };

  const ingredientIds = base.ingredients.map((ri) => ri.ingredientId);
  if (ingredientIds.length === 0) {
    return { recipes: [], baseRecipeId: id };
  }

  const candidates = await prisma.recipe.findMany({
    where: {
      id: { not: id },
      ingredients: { some: { ingredientId: { in: ingredientIds } } },
    },
    select: {
      id: true,
      title: true,
      author: { select: { username: true } },
      ingredients: { select: { ingredientId: true } },
    },
    take: 50,
  });

  const scored = candidates
    .map((r) => {
      const setB = new Set(r.ingredients.map((x) => x.ingredientId));
      const overlap = ingredientIds.filter((i) => setB.has(i)).length;
      return { recipe: r, overlap };
    })
    .sort((a, b) => b.overlap - a.overlap)
    .slice(0, limit)
    .map(({ recipe, overlap }) => ({
      id: recipe.id,
      title: recipe.title,
      author: recipe.author,
      sharedIngredientCount: overlap,
    }));

  return { recipes: scored, baseRecipeId: id };
}
