/**
 * Recipe catalog for seeding. Ingredients are matched by name (must exist in pantry list).
 * Clusters share core ingredient sets so /api/recipes/match (AND logic) returns results
 * when users pick 2–4 items from the same cuisine family.
 */

export const PANTRY_INGREDIENTS = [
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
  // extras for richer overlap
  "Eggplant",
  "Feta cheese",
  "Ground pork",
  "Peanut butter",
  "Fish sauce",
  "Tomato paste",
  "Chili flakes",
  "Apple",
  "Crusty bread",
];

export const AMOUNTS = [
  "1 tsp",
  "1 tbsp",
  "2 tbsp",
  "1/2 cup",
  "1 cup",
  "2 cloves",
  "200 g",
  "1 pinch",
  "3 tbsp",
  "1 lb",
];

/**
 * @type {Array<{ title: string, ingredients: string[], instructions: string }>}
 */
export const RECIPES = [
  // ── Italian (core: pasta / tomato / garlic / olive oil / basil) ──
  {
    title: "Classic Margherita Pizza",
    ingredients: [
      "All-purpose flour",
      "Tomato",
      "Fresh basil",
      "Olive oil",
      "Garlic",
      "Salt",
      "Cheddar cheese",
    ],
    instructions:
      "Stretch dough with flour, brush with olive oil and minced garlic.\nTop with sliced tomato, torn basil, and cheese.\nBake at 475°F until the crust is golden, about 12 minutes.",
  },
  {
    title: "Spaghetti Carbonara",
    ingredients: ["Pasta", "Eggs", "Parmesan cheese", "Bacon", "Black pepper", "Salt"],
    instructions:
      "Cook pasta until al dente; crisp bacon in a pan.\nWhisk eggs with parmesan and pepper.\nToss hot pasta with bacon, then remove from heat and fold in egg mixture until silky.",
  },
  {
    title: "Tomato Basil Soup",
    ingredients: [
      "Tomato",
      "Fresh basil",
      "Garlic",
      "Olive oil",
      "Yellow onion",
      "Vegetable stock",
      "Heavy cream",
    ],
    instructions:
      "Sauté onion and garlic in olive oil until soft.\nAdd tomato and stock; simmer 20 minutes.\nBlend smooth, stir in cream and basil, season with salt.",
  },
  {
    title: "Caprese Salad",
    ingredients: [
      "Tomato",
      "Fresh basil",
      "Olive oil",
      "Apple cider vinegar",
      "Salt",
      "Black pepper",
    ],
    instructions:
      "Slice tomatoes and arrange with basil leaves.\nDrizzle olive oil and a splash of vinegar.\nFinish with salt and cracked pepper.",
  },
  {
    title: "Minestrone",
    ingredients: [
      "Pasta",
      "Tomato",
      "Carrot",
      "Celery",
      "Yellow onion",
      "Vegetable stock",
      "Green beans",
      "Dried oregano",
    ],
    instructions:
      "Sweat onion, carrot, and celery in olive oil.\nAdd tomato, stock, and beans; simmer 25 minutes.\nStir in pasta and oregano; cook until pasta is tender.",
  },
  {
    title: "Creamy Mushroom Risotto",
    ingredients: [
      "Rice",
      "Mushroom",
      "Yellow onion",
      "Garlic",
      "Parmesan cheese",
      "Butter",
      "Vegetable stock",
    ],
    instructions:
      "Toast rice in butter, then add warm stock ladle by ladle.\nSauté mushrooms with garlic and fold in at the end.\nFinish with parmesan and adjust seasoning.",
  },
  {
    title: "Spinach and Ricotta Lasagna",
    ingredients: [
      "Pasta",
      "Spinach",
      "Plain yogurt",
      "Tomato",
      "Garlic",
      "Dried oregano",
      "Cheddar cheese",
    ],
    instructions:
      "Layer cooked pasta with wilted spinach and herbed yogurt.\nSpread garlicky tomato sauce between layers.\nTop with cheese and bake until bubbling.",
  },
  {
    title: "Tomato Garlic Pasta",
    ingredients: [
      "Pasta",
      "Tomato",
      "Garlic",
      "Olive oil",
      "Fresh basil",
      "Parmesan cheese",
      "Salt",
    ],
    instructions:
      "Cook pasta; gently sauté garlic in olive oil.\nAdd chopped tomato and simmer until saucy.\nToss pasta with sauce, basil, and parmesan.",
  },
  {
    title: "Creamy Tomato Pasta",
    ingredients: [
      "Pasta",
      "Tomato",
      "Garlic",
      "Heavy cream",
      "Parmesan cheese",
      "Olive oil",
      "Fresh basil",
    ],
    instructions:
      "Simmer garlic and tomato in olive oil.\nStir in cream and parmesan for a pink sauce.\nCoat pasta and finish with basil.",
  },
  {
    title: "One-Pot Pasta Primavera",
    ingredients: [
      "Pasta",
      "Zucchini",
      "Bell pepper",
      "Tomato",
      "Garlic",
      "Olive oil",
      "Parmesan cheese",
    ],
    instructions:
      "Cook pasta with vegetables in lightly salted water.\nDrain, reserving liquid; toss with garlic oil.\nAdd parmesan and a splash of pasta water.",
  },

  // ── Asian stir-fry (core: soy sauce / garlic / ginger / sesame oil / rice) ──
  {
    title: "Chicken Tikka Masala",
    ingredients: [
      "Chicken breast",
      "Tomato",
      "Heavy cream",
      "Ginger",
      "Garlic",
      "Ground cumin",
      "Rice",
    ],
    instructions:
      "Brown chicken with ginger, garlic, and cumin.\nSimmer in tomato until thickened, then stir in cream.\nServe over steamed rice.",
  },
  {
    title: "Beef and Broccoli",
    ingredients: [
      "Ground beef",
      "Broccoli",
      "Soy sauce",
      "Garlic",
      "Ginger",
      "Rice",
      "Sesame oil",
    ],
    instructions:
      "Stir-fry beef until browned; set aside.\nFlash-cook broccoli with garlic and ginger.\nReturn beef, add soy sauce, serve over rice with sesame oil.",
  },
  {
    title: "Vegetable Stir-Fry",
    ingredients: [
      "Broccoli",
      "Bell pepper",
      "Carrot",
      "Soy sauce",
      "Garlic",
      "Ginger",
      "Sesame oil",
      "Rice",
    ],
    instructions:
      "Cut vegetables evenly for quick cooking.\nStir-fry over high heat with garlic and ginger.\nSeason with soy sauce and sesame oil; serve over rice.",
  },
  {
    title: "Thai Green Curry with Vegetables",
    ingredients: [
      "Coconut milk",
      "Bell pepper",
      "Zucchini",
      "Ginger",
      "Garlic",
      "Fish sauce",
      "Fresh basil",
      "Rice",
    ],
    instructions:
      "Simmer coconut milk with ginger and garlic.\nAdd vegetables and fish sauce; cook until tender.\nFinish with basil and serve with rice.",
  },
  {
    title: "Korean Bibimbap Bowl",
    ingredients: [
      "Rice",
      "Eggs",
      "Spinach",
      "Carrot",
      "Soy sauce",
      "Sesame oil",
      "Garlic",
      "Ground beef",
    ],
    instructions:
      "Arrange rice with sautéed beef, spinach, and carrot.\nFry an egg sunny-side up for the top.\nDrizzle soy sauce and sesame oil before mixing.",
  },
  {
    title: "Miso-Glazed Eggplant",
    ingredients: [
      "Eggplant",
      "Soy sauce",
      "Ginger",
      "Garlic",
      "Sesame oil",
      "Honey",
      "Rice",
    ],
    instructions:
      "Roast eggplant halves until soft.\nBrush with soy, ginger, garlic, honey glaze.\nServe over rice with sesame oil.",
  },
  {
    title: "Shrimp Pad Thai",
    ingredients: [
      "Shrimp",
      "Pasta",
      "Peanut butter",
      "Lime",
      "Soy sauce",
      "Eggs",
      "Garlic",
    ],
    instructions:
      "Soak noodles (pasta) until pliable.\nStir-fry shrimp and garlic, push aside and scramble eggs.\nToss with soy, lime, and peanut butter sauce.",
  },
  {
    title: "Teriyaki Chicken Bowl",
    ingredients: [
      "Chicken breast",
      "Rice",
      "Soy sauce",
      "Ginger",
      "Garlic",
      "Honey",
      "Sesame oil",
      "Broccoli",
    ],
    instructions:
      "Simmer soy, honey, ginger, and garlic for teriyaki glaze.\nPan-sear chicken and steam broccoli.\nSlice chicken over rice and glaze generously.",
  },
  {
    title: "Soy-Ginger Tofu Stir-Fry",
    ingredients: [
      "Tofu",
      "Broccoli",
      "Soy sauce",
      "Ginger",
      "Garlic",
      "Sesame oil",
      "Rice",
    ],
    instructions:
      "Crisp tofu cubes in a hot pan.\nAdd broccoli, ginger, and garlic.\nFinish with soy sauce and serve over rice.",
  },
  {
    title: "Honey Garlic Chicken",
    ingredients: [
      "Chicken breast",
      "Garlic",
      "Honey",
      "Soy sauce",
      "Rice",
      "Ginger",
    ],
    instructions:
      "Sear chicken until golden.\nSimmer with honey, soy, garlic, and ginger until glossy.\nServe over rice.",
  },
  {
    title: "Ginger Scallion Noodles",
    ingredients: [
      "Pasta",
      "Ginger",
      "Soy sauce",
      "Sesame oil",
      "Garlic",
      "Yellow onion",
    ],
    instructions:
      "Cook noodles and drain.\nSauté ginger, garlic, and onion in sesame oil.\nToss noodles with soy sauce and aromatics.",
  },
  {
    title: "Pepper Steak Stir-Fry",
    ingredients: [
      "Ground beef",
      "Bell pepper",
      "Soy sauce",
      "Garlic",
      "Ginger",
      "Rice",
      "Sesame oil",
    ],
    instructions:
      "Stir-fry beef with garlic and ginger.\nAdd bell pepper strips and soy sauce.\nServe over rice with sesame oil.",
  },
  {
    title: "Mushroom Fried Rice",
    ingredients: [
      "Rice",
      "Mushroom",
      "Eggs",
      "Soy sauce",
      "Garlic",
      "Green peas",
      "Sesame oil",
    ],
    instructions:
      "Use day-old rice for best texture.\nScramble eggs, then stir-fry mushrooms and garlic.\nToss rice with soy, peas, and eggs.",
  },

  // ── Mexican / Latin (core: beans / tomato / bell pepper / cumin / cheddar) ──
  {
    title: "Beef Tacos with Fresh Salsa",
    ingredients: [
      "Ground beef",
      "Tomato",
      "Bell pepper",
      "Cheddar cheese",
      "Yellow onion",
      "Paprika",
      "Fresh cilantro",
      "Lime",
    ],
    instructions:
      "Brown beef with onion and paprika.\nDice tomato, pepper, and cilantro for salsa.\nServe in warm shells with cheese and lime.",
  },
  {
    title: "Huevos Rancheros",
    ingredients: [
      "Eggs",
      "Black beans",
      "Tomato",
      "Bell pepper",
      "Cheddar cheese",
      "Hot sauce",
      "Yellow onion",
    ],
    instructions:
      "Simmer tomato, pepper, and onion for ranchero sauce.\nWarm beans; fry eggs sunny-side up.\nLayer beans, eggs, cheese, and hot sauce.",
  },
  {
    title: "Stuffed Bell Peppers",
    ingredients: [
      "Bell pepper",
      "Ground beef",
      "Rice",
      "Tomato",
      "Yellow onion",
      "Cheddar cheese",
      "Paprika",
    ],
    instructions:
      "Hollow peppers and blanch briefly.\nMix cooked rice, beef, tomato, and onion with paprika.\nStuff peppers, top with cheese, bake until tender.",
  },
  {
    title: "Falafel Rice Bowls",
    ingredients: [
      "Chickpeas",
      "Rice",
      "Fresh cilantro",
      "Lime",
      "Garlic",
      "Ground cumin",
      "Plain yogurt",
    ],
    instructions:
      "Mash chickpeas with garlic, cumin, and herbs; form patties and bake.\nServe over rice with yogurt and lime.\nGarnish with cilantro.",
  },
  {
    title: "Black Bean Burrito Bowl",
    ingredients: [
      "Black beans",
      "Rice",
      "Tomato",
      "Bell pepper",
      "Cheddar cheese",
      "Yellow onion",
      "Ground cumin",
      "Fresh cilantro",
    ],
    instructions:
      "Season beans with cumin and onion.\nLayer rice, beans, tomato, and pepper.\nTop with cheese and cilantro.",
  },
  {
    title: "Cheesy Bean Skillet",
    ingredients: [
      "Black beans",
      "Tomato",
      "Bell pepper",
      "Cheddar cheese",
      "Yellow onion",
      "Paprika",
      "Hot sauce",
    ],
    instructions:
      "Sauté onion and pepper; add beans and tomato.\nSimmer with paprika until thick.\nMelt cheese on top and finish with hot sauce.",
  },

  // ── Seafood (core: shrimp/salmon + garlic + lemon + butter) ──
  {
    title: "Garlic Butter Shrimp",
    ingredients: [
      "Shrimp",
      "Garlic",
      "Butter",
      "Lemon",
      "Fresh parsley",
      "Salt",
      "Black pepper",
    ],
    instructions:
      "Melt butter with garlic until fragrant.\nSear shrimp 1–2 minutes per side.\nFinish with lemon juice and parsley.",
  },
  {
    title: "Baked Salmon with Lemon",
    ingredients: [
      "Salmon fillet",
      "Lemon",
      "Olive oil",
      "Garlic",
      "Fresh parsley",
      "Salt",
      "Black pepper",
    ],
    instructions:
      "Place salmon on a lined sheet.\nDrizzle olive oil, garlic, lemon, salt, and pepper.\nBake at 400°F until flaky, about 12 minutes.",
  },
  {
    title: "Lemon Herb Salmon Rice Bowl",
    ingredients: [
      "Salmon fillet",
      "Rice",
      "Lemon",
      "Garlic",
      "Fresh parsley",
      "Olive oil",
      "Butter",
    ],
    instructions:
      "Bake salmon with lemon and garlic.\nFlake over steamed rice.\nDrizzle with butter, olive oil, and parsley.",
  },
  {
    title: "Garlic Lemon Shrimp Pasta",
    ingredients: [
      "Shrimp",
      "Pasta",
      "Garlic",
      "Lemon",
      "Olive oil",
      "Fresh parsley",
      "Butter",
    ],
    instructions:
      "Cook pasta; sauté shrimp with garlic in butter.\nDeglaze with lemon and olive oil.\nToss with pasta and parsley.",
  },
  {
    title: "Crispy Fish Tacos",
    ingredients: [
      "Salmon fillet",
      "Spinach",
      "Lime",
      "Fresh cilantro",
      "Hot sauce",
      "Plain yogurt",
    ],
    instructions:
      "Season salmon and pan-sear until crisp.\nShred spinach for a quick slaw with lime and cilantro.\nServe with yogurt and hot sauce.",
  },

  // ── Mediterranean / veggie bowls ──
  {
    title: "Greek Salad with Feta",
    ingredients: [
      "Tomato",
      "Zucchini",
      "Feta cheese",
      "Olive oil",
      "Lemon",
      "Dried oregano",
      "Salt",
      "Black pepper",
    ],
    instructions:
      "Cube tomato and zucchini.\nToss with olive oil, lemon, oregano, salt, and pepper.\nCrumble feta on top.",
  },
  {
    title: "Ratatouille",
    ingredients: [
      "Zucchini",
      "Eggplant",
      "Tomato",
      "Bell pepper",
      "Yellow onion",
      "Garlic",
      "Olive oil",
      "Fresh basil",
    ],
    instructions:
      "Slice vegetables evenly.\nLayer in a baking dish with garlic and olive oil.\nBake until tender; finish with basil.",
  },
  {
    title: "Mediterranean Chickpea Bowl",
    ingredients: [
      "Chickpeas",
      "Tomato",
      "Zucchini",
      "Feta cheese",
      "Olive oil",
      "Lemon",
      "Fresh parsley",
    ],
    instructions:
      "Combine chickpeas, tomato, and zucchini.\nDress with olive oil and lemon.\nTop with feta and parsley.",
  },
  {
    title: "Quinoa Veggie Bowl",
    ingredients: [
      "Quinoa",
      "Chickpeas",
      "Bell pepper",
      "Spinach",
      "Lemon",
      "Olive oil",
      "Ground cumin",
    ],
    instructions:
      "Cook quinoa and fluff.\nSauté pepper and spinach; add chickpeas and cumin.\nServe bowls with lemon and olive oil.",
  },
  {
    title: "Coconut Curry Lentils",
    ingredients: [
      "Red lentils",
      "Coconut milk",
      "Ginger",
      "Garlic",
      "Tomato",
      "Ground cumin",
      "Spinach",
    ],
    instructions:
      "Simmer lentils in coconut milk with ginger and garlic.\nStir in tomato and cumin.\nWilt spinach before serving.",
  },
  {
    title: "Lentil Tomato Soup",
    ingredients: [
      "Red lentils",
      "Tomato",
      "Carrot",
      "Yellow onion",
      "Garlic",
      "Vegetable stock",
      "Ground cumin",
    ],
    instructions:
      "Sauté onion, carrot, and garlic.\nAdd lentils, tomato, stock, and cumin.\nSimmer until lentils break down.",
  },

  // ── Comfort / breakfast / soups ──
  {
    title: "French Onion Soup",
    ingredients: [
      "Yellow onion",
      "Butter",
      "Vegetable stock",
      "Worcestershire sauce",
      "Cheddar cheese",
      "Salt",
      "Black pepper",
    ],
    instructions:
      "Caramelize onions slowly in butter.\nDeglaze with stock and Worcestershire.\nTop with cheese and broil until melted.",
  },
  {
    title: "Homestyle Chicken Noodle Soup",
    ingredients: [
      "Chicken breast",
      "Pasta",
      "Carrot",
      "Celery",
      "Yellow onion",
      "Vegetable stock",
      "Fresh parsley",
    ],
    instructions:
      "Simmer chicken in stock with mirepoix.\nShred chicken and return to pot.\nAdd pasta and cook until tender; garnish with parsley.",
  },
  {
    title: "Shepherd's Pie",
    ingredients: [
      "Ground beef",
      "Potato",
      "Carrot",
      "Yellow onion",
      "Butter",
      "Vegetable stock",
      "Cheddar cheese",
    ],
    instructions:
      "Cook beef with onion and carrot in stock.\nMash potatoes with butter.\nTop beef filling with potatoes and cheese; bake.",
  },
  {
    title: "New England Clam Chowder",
    ingredients: [
      "Potato",
      "Bacon",
      "Heavy cream",
      "Yellow onion",
      "Celery",
      "Vegetable stock",
      "Butter",
    ],
    instructions:
      "Render bacon; sauté onion and celery in butter.\nAdd potato and stock; simmer until tender.\nStir in cream and season.",
  },
  {
    title: "Pork Chops with Apple Pan Sauce",
    ingredients: [
      "Ground pork",
      "Apple",
      "Yellow onion",
      "Butter",
      "Dried thyme",
      "Salt",
      "Black pepper",
    ],
    instructions:
      "Sear pork chops (patties) until browned.\nSauté apple and onion in butter with thyme.\nSpoon pan sauce over pork.",
  },
  {
    title: "Grilled Chicken Banh Mi",
    ingredients: [
      "Chicken breast",
      "Crusty bread",
      "Carrot",
      "Fresh cilantro",
      "Lime",
      "Soy sauce",
      "Garlic",
    ],
    instructions:
      "Marinate chicken in soy and garlic; grill or sear.\nQuick-pickle carrot with lime.\nStuff bread with chicken, carrot, and cilantro.",
  },
  {
    title: "Chicken Caesar Salad Bowl",
    ingredients: [
      "Chicken breast",
      "Spinach",
      "Parmesan cheese",
      "Garlic",
      "Lemon",
      "Olive oil",
      "Black pepper",
    ],
    instructions:
      "Grill chicken and slice.\nToss spinach with garlic-lemon dressing and parmesan.\nTop with chicken and pepper.",
  },
  {
    title: "Breakfast Veggie Scramble",
    ingredients: [
      "Eggs",
      "Spinach",
      "Bell pepper",
      "Yellow onion",
      "Cheddar cheese",
      "Butter",
      "Salt",
    ],
    instructions:
      "Sauté onion and pepper in butter.\nAdd spinach until wilted.\nScramble in eggs and cheese.",
  },
  {
    title: "Sweet Potato Hash",
    ingredients: [
      "Sweet potato",
      "Eggs",
      "Yellow onion",
      "Bell pepper",
      "Paprika",
      "Olive oil",
      "Salt",
    ],
    instructions:
      "Dice sweet potato and pan-fry with onion and pepper.\nSeason with paprika and salt.\nTop with fried eggs.",
  },
  {
    title: "Bacon Egg Breakfast Bowl",
    ingredients: [
      "Bacon",
      "Eggs",
      "Potato",
      "Cheddar cheese",
      "Yellow onion",
      "Black pepper",
    ],
    instructions:
      "Crisp bacon and sauté diced potato with onion.\nScramble eggs and fold in cheese.\nServe over potato hash with pepper.",
  },
  {
    title: "Savory Herb Omelette",
    ingredients: [
      "Eggs",
      "Fresh parsley",
      "Cheddar cheese",
      "Butter",
      "Salt",
      "Black pepper",
      "Milk",
    ],
    instructions:
      "Whisk eggs with milk, salt, and pepper.\nCook slowly in butter.\nFill with cheese and parsley, fold, and serve.",
  },
];
