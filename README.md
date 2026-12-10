# SmartChef

SmartChef is a full-stack recipe web app: browse and search community recipes, **match dishes to the ingredients you have**, and—when signed in—create and manage your own recipes. Admin accounts maintain the shared ingredient catalog. Authentication uses **bcrypt** password hashing and a **JWT** stored in an **HTTP-only cookie**.

---

## Live demo

| | Link |
| --- | --- |
| **Website** | https://final-project-kangaroo.vercel.app |
| **API** | https://smartchef-api-cf1g.onrender.com |

> [!NOTE]
> **Please wait about 1 minute on the first visit.** The free-tier Render API sleeps after
> inactivity, so the first request must wake the server and reconnect to the database.
> SmartChef shows a startup banner and retries `/api/ping` automatically. On **Recipes** /
> **Search**, a wake-up note also appears under the loading spinner. If it still fails, use
> **Try again**.

Hosted on **Vercel** (client) and **Render** (API + PostgreSQL).

**Try it:** open **Search**, pick a few pantry items (e.g. Garlic + Soy sauce), and browse matching recipes. Sample data includes **72 ingredients** and **51 recipes** grouped by cuisine so common combinations return results.

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@seed.smartchef.local` | `SeedAdmin!99` |
| **Member** | `cook@seed.smartchef.local` | `SeedCook!99` |

Deployment and database maintenance notes: **[docs/deployment.md](docs/deployment.md)**.

---

## Features

- Account registration, sign-in, and sign-out  
- Recipe list with debounced search, author filter, and pagination  
- Recipe detail, create, edit, and delete (own recipes only)  
- **Ingredient search** — returns recipes that contain **all** selected items (AND match), with optional Spoonacular suggestions  
- **Ask SmartChef** — natural-language questions via LLM tool calling (`search_recipes_by_text`, `match_recipes_by_ingredients`); mock mode works without an API key  
- **Add a recipe from a photo or PDF** (signed in; local development only for now) — the AI extracts title, ingredients and steps into an editable card; you fix anything and save. Falls back from the model to a rule-based parser (PDF) or OCR (photo), then to manual entry, so an upload never dead-ends. Measured by an eval suite, traced with OpenTelemetry — see [Recipe capture](#recipe-capture)  
- Light / dark theme (persisted locally; respects system preference on first visit)  
- **Admin:** manage the shared ingredient catalog  

---

## Tech stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, React Router 7, Vite 6 |
| **Backend** | Node.js, Express, Prisma ORM, PostgreSQL |
| **Auth** | bcrypt, JWT in HTTP-only cookie, CORS with credentials |
| **Testing** | Vitest (API tool-calling, capture pipeline, routes + client RTL); capture eval suite; GitHub Actions CI |
| **Hosting** | Vercel, Render |
| **Product AI** | OpenAI Chat Completions tool calling (optional); `ASSISTANT_MODE=mock` offline loop |

---

## Recipe capture

`POST /api/capture/extract` turns a photo or PDF into a draft. Nothing is saved until you press **Save recipe**.

> **Local only for now.** The route and the card are on in local development and **off on the live demo**; enabling them on a deploy takes `CAPTURE_ENABLED=true` on the API and `VITE_CAPTURE_ENABLED=true` on the client.

| Piece | Where |
|---|---|
| Pipeline (detect → PDF text / vision LLM → parser / OCR → catalog match) | `api/src/lib/capture/` |
| Upload + draft card (progress, edit, save) | `client/src/components/RecipeCapture.jsx` |
| Eval: 40 synthetic PDFs and photos with known answers | `api/evals/capture/` → reports in `docs/evals/` |
| Runbook and failure drill | `docs/ops/` |

```bash
cd api
npm run eval:capture -- --mode parser --gate   # offline, runs in CI
npm run eval:capture -- --mode live            # real model (needs OPENAI_API_KEY)
```

Tracing: set `OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318`, run Jaeger (see the runbook), then `npm run dev`.

---

## Project structure

```
client/                   # React SPA (Vite)
api/                      # REST API + Prisma
  prisma/
    seed-recipes-data.js  # Curated recipes with explicit ingredient links
docs/deployment.md        # Production ops (Render / Vercel)
accessibility_reports/    # Accessibility audit screenshots
```

---

## Run locally

### 1. Database

```bash
docker run --name smartchef-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=smartchef -p 5432:5432 -d postgres:16
```

### 2. API

```bash
cd api
cp .env.example .env
npm install
npx prisma migrate dev
npm run db:seed    # optional: demo users + sample recipes
npm run dev
```

Set `DATABASE_URL`, `JWT_SECRET`, and `CLIENT_ORIGIN=http://localhost:5173` in **`api/.env`**. API default: **http://localhost:4000**.

### 3. Client

```bash
cd client
npm install
npm run dev
```

Open **http://localhost:5173** (`/api` is proxied to port 4000 in dev).

### Tests

```bash
cd client && npm test
```

---

## Configuration

API variables: **`api/.env.example`**. Optional Spoonacular key enables external recipe ideas on the Search page.
