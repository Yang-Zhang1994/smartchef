# SmartChef

SmartChef is a recipe web app: browse and search community recipes, match recipes to the ingredients you have (including optional ideas from Spoonacular), and—when you sign in—add and manage your own recipes. **Admin** accounts can maintain the shared ingredient list. Sign-in uses a secure **HTTP-only cookie** with a server-signed token.

---

## Live app

| | Link |
| --- | --- |
| **Website** | https://final-project-kangaroo.vercel.app |
| **API** | https://smartchef-api-cf1g.onrender.com |

The live site uses **PostgreSQL on Render** behind the API. Free-tier Postgres may be **suspended after inactivity** or **removed after ~90 days**; the API web service can also spin down when idle (first request may take ~30–60s).

### Restore production data

If recipes do not load (`502` on `/api/recipes`):

1. [Render Dashboard](https://dashboard.render.com) → **+ New → PostgreSQL** (or **Resume** if the database still exists).
2. Copy **External Database URL**; append `?sslmode=require` if missing.
3. Open web service **`smartchef-api`** → **Environment** → set `DATABASE_URL`, confirm `CLIENT_ORIGIN=https://final-project-kangaroo.vercel.app`, then **Manual Deploy**.
4. On first boot with an empty database, the API runs migrations and seeds sample data automatically.
5. To **re-seed** after replacing the database (or to refresh recipe–ingredient links):

```bash
cd api
export DATABASE_URL='postgresql://USER:PASS@HOST/DB?sslmode=require'
npm run seed:force-recipes
```

Helper script (resume via API, verify connection, check live endpoints):

```bash
./scripts/render-db-recover.sh help
```

---

## What you can do

- Create an account, sign in, and sign out  
- Browse recipes, search with debounce, filter by author, and use pagination  
- Open a recipe, add new ones, edit or delete your own  
- **Search by ingredients** — SmartChef returns recipes that contain **all** selected pantry items (AND match), then optionally explore Spoonacular results  
- Switch **light or dark theme** (saved on this device; first visit follows your system preference)  
- **Admins:** add, edit, or remove ingredients on the catalog  

### Ingredient matching examples

Try **Search** on the live site with combinations such as:

| Selected ingredients | Example matches |
| --- | --- |
| Garlic + Soy sauce | Teriyaki Chicken Bowl, Honey Garlic Chicken, Beef and Broccoli, … |
| Pasta + Tomato + Garlic | Tomato Garlic Pasta, Creamy Tomato Pasta, One-Pot Pasta Primavera |
| Chicken breast + Rice + Soy sauce | Teriyaki Chicken Bowl, Honey Garlic Chicken |
| Shrimp + Garlic + Lemon | Garlic Butter Shrimp, Garlic Lemon Shrimp Pasta |

Seed data groups recipes by cuisine family so common pantry combos overlap across multiple dishes.

---

## Tech stack

| Layer | Technologies |
| --- | --- |
| **Website** | React 19, React Router 7, Vite 6 |
| **API** | Node.js, Express, Prisma, PostgreSQL |
| **Auth** | bcrypt password hashing, JWT in an HTTP-only cookie, CORS with credentials |
| **Hosting** | Vercel (client), Render (API + Postgres) |

---

## Project layout

```
client/                 # React app (Vite)
api/                    # REST API and database layer (Prisma)
  prisma/
    seed-recipes-data.js  # 51 recipes with explicit ingredient links
scripts/                # Render DB recovery helpers
accessibility_reports/  # Accessibility score images (PNG)
```

---

## Run SmartChef on your machine

### 1. Database

Example: run PostgreSQL with Docker.

```bash
docker run --name smartchef-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=smartchef -p 5432:5432 -d postgres:16
```

### 2. API

```bash
cd api
cp .env.example .env
npm install
npx prisma migrate dev
npm run dev
```

In **`api/.env`**, set at least `DATABASE_URL`, `JWT_SECRET`, and `CLIENT_ORIGIN=http://localhost:5173`. The API serves at **http://localhost:4000** unless you set `PORT`.

### 3. Website

```bash
cd client
npm install
npm run dev
```

Open **http://localhost:5173**. While developing, requests to **`/api`** are forwarded to the API on port 4000.

### 4. Sample data

Populate example users, **72 pantry ingredients**, and **51 recipes** with realistic ingredient links:

```bash
cd api && npm run db:seed
```

Re-running the seed is idempotent: existing recipe titles are skipped. To **replace all seeded recipes** (e.g. after a DB swap):

```bash
cd api && npm run seed:force-recipes
```

Demo accounts:

| Role | Email | Password | Try this |
| --- | --- | --- | --- |
| **Admin** | `admin@seed.smartchef.local` | `SeedAdmin!99` | Ingredient catalog (admin-only) |
| **Member** | `cook@seed.smartchef.local` | `SeedCook!99` | Posting and editing your own recipes |

---

## Configuration

See **`api/.env.example`** for all API variables (`DATABASE_URL`, `JWT_SECRET`, `CLIENT_ORIGIN`, optional Spoonacular keys, etc.).

For a **production build** of the website when it is hosted on a different domain than the API, set **`VITE_API_BASE_URL`** to the public API URL (no trailing slash) before running `npm run build` in `client/`.

---

## Automated tests

```bash
cd client && npm test
```

Uses **Vitest** and **React Testing Library** (8 tests).

---

## Accessibility

PNG snapshots of accessibility checks for several main screens are in **`accessibility_reports/`**.
