# PART1 - SmartChef Project Specification

## 1. Project Description

**SmartChef** is a specialized SaaS web application designed to help home cooks reduce food waste and discover new dishes through an **Ingredient-to-Recipe** matching system.

The core value of the platform lies in its ability to take a user's current inventory (e.g., tomatoes, eggs) and intelligently suggest recipes by leveraging both:
- a curated local database, and
- an external culinary API,

including detailed nutritional information and cooking steps.

### Intended Functionalities and Scope (CRUD)

- **Create**: Users can upload their own private recipes, and Admins can populate the global ingredient database.
- **Read**: Users can browse a paginated list of recipes, search by keyword, and view recipe detail pages with ingredients and instructions.
- **Update**: Users can edit their own uploaded recipes; Admins can update any content for moderation.
- **Delete**: Users can remove their own content; Admins can delete any user-generated content and manage user accounts.

## 2. Database Diagram

We are using Prisma to model the data. The application includes a junction table (`RECIPE_INGREDIENT`) to support the many-to-many relationship between recipes and ingredients.

```mermaid
erDiagram
    USER ||--o{ RECIPE : "User.id -> Recipe.authorId"
    RECIPE ||--o{ RECIPE_INGREDIENT : "Recipe.id -> Recipe_Ingredient.recipeId"
    INGREDIENT ||--o{ RECIPE_INGREDIENT : "Ingredient.id -> Recipe_Ingredient.ingredientId"

    USER {
        Int id PK
        String email UK
        String password
        String username
        String role "admin | user"
    }

    RECIPE {
        Int id PK
        String title
        String instructions "Detailed cooking steps (Text)"
        Int authorId FK
        DateTime createdAt
    }

    INGREDIENT {
        Int id PK
        String name UK
    }

    RECIPE_INGREDIENT {
        Int id PK
        Int recipeId FK
        Int ingredientId FK
        String amount "e.g., 2 pieces, 500g"
    }
```

## 3. User Roles Definition

The application supports two roles for Role-Based Access Control (RBAC):

| Role | Permissions and Capabilities |
|---|---|
| Admin | Can create, read, update, and delete all content (recipes, ingredients, users). Has global moderation power and manages the standard ingredient list. |
| User | Can read all content. Can create, update, and delete only their own uploaded recipes. Can manage their personal pantry and use the ingredient-matching feature. |

## 4. Pages and Endpoints

### List of Pages

- **Homepage (`/`)**: Public landing page with product introduction, Login/Register links, and a Dark Mode toggle.
- **Search Dashboard (`/search`)**: Main hub where users input/select ingredients to trigger matching.
- **Recipe Results (`/recipes`)**: Paginated list of matched recipes with filtering and debounced search.
- **Recipe Detail (`/recipes/:id`)**: Full instructions plus ingredient amounts.
- **Create/Edit Recipe (`/recipes/manage`)**: Protected form for recipe submission and modification.

### List of API Endpoints

| Endpoint | Method | Role Requirement | Usage |
|---|---|---|---|
| `/api/register` | POST | None (Public) | Account creation with default `user` role. |
| `/api/login` | POST | None (Public) | Authentication via secure token cookies. |
| `/api/logout` | POST | Authenticated | Clears token cookie. |
| `/api/recipes` | GET | None (Public) | Fetches paginated recipes (supports filtering/search). |
| `/api/recipes/match` | GET | None (Public) | Core logic: matches recipes by query-param ingredient IDs. |
| `/api/recipes/:id` | GET | None (Public) | Fetches full instructions/ingredients for one recipe. |
| `/api/recipes` | POST | Authenticated | Inserts a new recipe with server-side validation. |
| `/api/recipes/:id` | PUT | Owner or Admin | Updates a recipe (author-only or admin). |
| `/api/recipes/:id` | DELETE | Owner or Admin | Deletes a recipe (optimistic update). |

### Endpoint Usage and Role Mapping

- **Homepage**: No API calls required.
- **Register/Login pages**: `POST /api/register`, `POST /api/login`.
- **Search Dashboard**: `GET /api/ingredients` (public ingredient list).
- **Recipe Results**: `GET /api/recipes/match` (public read-only).
- **Recipe Detail**: `GET /api/recipes/:id`; if Owner/Admin, UI enables `DELETE /api/recipes/:id`.
- **Create Recipe**: `POST /api/recipes` (requires authenticated role).

## 5. UX States Planning

For all data-fetching pages (Recipe Results, Recipe Detail, Search), the following UI states are planned:

- **Loading State**: Skeleton screen or chef-hat spinner during database/external API requests.
- **Error State**: Friendly error message (e.g., *"Our kitchen is temporarily closed!"*) plus a Retry button.
- **Empty State**: If no recipes match selected ingredients, show *"No recipes found. Try removing an ingredient!"* and suggest common ingredients.

