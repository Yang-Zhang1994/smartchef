# SmartChef

SmartChef is a recipe web app: browse and search community recipes, match recipes to the ingredients you have (including optional ideas from Spoonacular), and—when you sign in—add and manage your own recipes. **Admin** accounts can maintain the shared ingredient list. Sign-in uses a secure **HTTP-only cookie** with a server-signed token.

---

## Live app

| | Link |
| --- | --- |
| **Website** | https://final-project-kangaroo.vercel.app |
| **API** | https://smartchef-api-cf1g.onrender.com |

The live site uses **PostgreSQL** on Render behind the API.

**If recipes do not load:** the Render Postgres instance may be suspended or expired. In [Render Dashboard](https://dashboard.render.com): create or resume a PostgreSQL database, set the web service `DATABASE_URL` (add `?sslmode=require` if missing), set `CLIENT_ORIGIN=https://final-project-kangaroo.vercel.app`, then redeploy. On boot, the API runs migrations and seeds sample data when the database is empty.

---

## What you can do

- Create an account, sign in, and sign out  
- Browse recipes, search with debounce, filter by author, and use pagination  
- Open a recipe, add new ones, edit or delete your own  
- **Search by ingredients** (match all selected items in SmartChef, then optionally explore Spoonacular results)  
- Switch **light or dark theme** (saved on this device; first visit follows your system preference)  
- **Admins:** add, edit, or remove ingredients on the catalog  

---

## Tech stack

| Layer | Technologies |
| --- | --- |
| **Website** | React 19, React Router 7, Vite 6 |
| **API** | Node.js, Express, Prisma, PostgreSQL |
| **Auth** | Encrypted passwords, JWT in an HTTP-only cookie, CORS with credentials |

---

## Project layout

```
client/                 # React app (Vite)
api/                    # REST API and database layer (Prisma)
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

### 4. Sample data (optional)

Populate example users and recipes:

```bash
cd api && npm run db:seed
```

This adds **60+ ingredients** and **30 recipes** with familiar dish names (e.g. Margherita pizza, tikka masala, pad thai). Re-running the seed skips any recipe whose title already matches one of those 30 names, so it stays safe to run more than once.

Then you can sign in with:

| Role | Email | Password | Try this |
| --- | --- | --- | --- |
| **Admin** | `admin@seed.smartchef.local` | `SeedAdmin!99` | Ingredient list and other admin-only screens |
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

Uses **Vitest** and **React Testing Library**.

---

## Accessibility

PNG snapshots of accessibility checks for several main screens are in **`accessibility_reports/`**.
