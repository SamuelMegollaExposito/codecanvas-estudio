#!/bin/sh
# Container entrypoint: apply pending migrations, optionally seed, then start the API.
set -e

echo "[entrypoint] Applying database migrations..."
npx prisma migrate deploy

if [ "${SEED_ON_START}" = "true" ]; then
  echo "[entrypoint] Seeding demo data (idempotent)..."
  node dist/prisma/seed/seed.js
fi

echo "[entrypoint] Starting CodeCanvas API on port ${PORT:-4000}"
exec node dist/src/server.js
