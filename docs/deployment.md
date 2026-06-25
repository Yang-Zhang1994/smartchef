# Deployment & database maintenance

Operator notes for the **Render + Vercel** production setup. Not required to run the app locally.

## Architecture

| Component | Host | URL |
| --- | --- | --- |
| React client | Vercel | https://final-project-kangaroo.vercel.app |
| Express API | Render (web service `smartchef-api`) | https://smartchef-api-cf1g.onrender.com |
| PostgreSQL | Render | Connected via `DATABASE_URL` on the API service |

On boot, `api/start-production.mjs` runs `prisma migrate deploy`, seeds when the database is empty, then starts the API.

## Free-tier behavior

- **API web service** spins down after inactivity; the first request after idle may take ~30–60s.
- **Free Postgres** may be suspended after inactivity or removed after ~90 days of disuse.

## Restore after database loss

If `/api/recipes` returns **502** or the API logs show database connection errors:

1. [Render Dashboard](https://dashboard.render.com) → **+ New → PostgreSQL** (or **Resume** if the instance still exists).
2. Copy **External Database URL**; append `?sslmode=require` if missing.
3. Open web service **`smartchef-api`** → **Environment**:
   - `DATABASE_URL` — new connection string
   - `CLIENT_ORIGIN` — `https://final-project-kangaroo.vercel.app`
   - `JWT_SECRET` — keep existing value or generate a new one
4. **Manual Deploy** the API service.

An empty database is seeded automatically on deploy. To **rebuild recipe data** (e.g. refresh ingredient links):

```bash
cd api
export DATABASE_URL='postgresql://USER:PASS@HOST/DB?sslmode=require'
npm run seed:force-recipes
```

## Helper script

```bash
./scripts/render-db-recover.sh help    # usage
./scripts/render-db-recover.sh resume  # needs RENDER_API_KEY
./scripts/render-db-recover.sh verify  # needs DATABASE_URL
./scripts/render-db-recover.sh check-api
```

## Environment variables (API)

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Signs session cookies |
| `CLIENT_ORIGIN` | CORS allowed origin (Vercel URL in production) |
| `SPOONACULAR_API_KEY` | Optional; external recipe ideas on Search page |

See **`api/.env.example`** for local development values.

## Client production build

When the website is hosted on a different domain than the API:

```bash
cd client
export VITE_API_BASE_URL=https://smartchef-api-cf1g.onrender.com
npm run build
```
