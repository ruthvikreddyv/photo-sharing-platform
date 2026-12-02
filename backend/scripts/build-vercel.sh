#!/bin/sh
set -eu
# Keep the local SQLite schema and the production Postgres model in sync.
sed 's/provider = "sqlite"/provider = "postgresql"/' prisma/schema.prisma > prisma/production.prisma
npx --no-install prisma generate --schema prisma/production.prisma
npm run build
npm ci --prefix ../frontend
npm run build --prefix ../frontend -- --outDir ../backend/public
