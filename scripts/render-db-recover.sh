#!/usr/bin/env bash
# Recover SmartChef Render PostgreSQL: resume suspended DB or verify a new DATABASE_URL.
# Usage:
#   export RENDER_API_KEY=rnd_...   # from https://dashboard.render.com/u/settings#api-keys
#   ./scripts/render-db-recover.sh resume
#
#   export DATABASE_URL='postgresql://...'   # new or resumed connection string
#   ./scripts/render-db-recover.sh verify
#
#   ./scripts/render-db-recover.sh check-api   # test live API endpoints

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
API_DIR="$ROOT/api"
OLD_POSTGRES_ID="dpg-d7de4klckfvc73epjpj0"
API_BASE="https://smartchef-api-cf1g.onrender.com"

cmd="${1:-help}"

resume_db() {
  if [[ -z "${RENDER_API_KEY:-}" ]]; then
    echo "Set RENDER_API_KEY (Render Dashboard → Account Settings → API Keys)."
    exit 1
  fi
  echo "==> Listing Postgres instances..."
  curl -sS -H "Authorization: Bearer $RENDER_API_KEY" \
    "https://api.render.com/v1/postgres?limit=20" | node -e "
    let s=''; process.stdin.on('data',d=>s+=d); process.stdin.on('end',()=>{
      const j=JSON.parse(s);
      const rows = Array.isArray(j) ? j : (j.items || []);
      for (const row of rows) {
        const db = row.postgres || row;
        console.log([db.id, db.name, db.status || db.suspended || ''].filter(Boolean).join(' | '));
      }
    });
  "
  echo "==> Resuming $OLD_POSTGRES_ID (if still exists)..."
  http_code=$(curl -sS -o /tmp/render-resume.json -w "%{http_code}" -X POST \
    -H "Authorization: Bearer $RENDER_API_KEY" \
    "https://api.render.com/v1/postgres/${OLD_POSTGRES_ID}/resume")
  echo "HTTP $http_code"
  cat /tmp/render-resume.json
  echo
  if [[ "$http_code" == "202" ]]; then
    echo "Resume accepted. Wait 1–2 minutes, then: ./scripts/render-db-recover.sh verify"
  elif [[ "$http_code" == "404" || "$http_code" == "410" ]]; then
    echo "Instance gone or expired. Create a new free PostgreSQL in Render Dashboard,"
    echo "copy External Database URL, set it on web service smartchef-api, then redeploy."
  fi
}

verify_db() {
  if [[ -z "${DATABASE_URL:-}" ]]; then
    echo "Set DATABASE_URL to the Render External Database URL (?sslmode=require recommended)."
    exit 1
  fi
  cd "$API_DIR"
  export DATABASE_URL
  if [[ "$DATABASE_URL" != *sslmode=* ]]; then
    export DATABASE_URL="${DATABASE_URL}?sslmode=require"
  fi
  echo "==> prisma migrate deploy"
  npx prisma migrate deploy
  echo "==> recipe count"
  node -e "
    import { PrismaClient } from '@prisma/client';
    const p = new PrismaClient();
    try {
      const c = await p.recipe.count();
      console.log('recipes:', c);
      if (c === 0) {
        console.log('==> seeding empty database');
        const { execSync } = await import('node:child_process');
        execSync('node prisma/seed.js', { stdio: 'inherit' });
      }
    } finally { await p.\$disconnect(); }
  "
  echo "OK — update this URL on Render web service smartchef-api → Environment → DATABASE_URL, then Manual Deploy."
}

check_api() {
  echo "GET $API_BASE/api/ping"
  curl -sS "$API_BASE/api/ping"; echo
  echo "GET $API_BASE/api/recipes?limit=2"
  curl -sS -w "\nHTTP %{http_code}\n" "$API_BASE/api/recipes?limit=2" | tail -5
}

case "$cmd" in
  resume) resume_db ;;
  verify) verify_db ;;
  check-api) check_api ;;
  *)
    echo "Commands: resume | verify | check-api"
    echo "Dashboard: https://dashboard.render.com → Postgres → Resume or New"
    echo "Web service: smartchef-api → Environment → DATABASE_URL, CLIENT_ORIGIN, JWT_SECRET → Deploy"
    ;;
esac
