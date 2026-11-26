# Migrator image: applies packages/db/src/migrations to DATABASE_URL, then exits.
# Build from the repo root:  docker build -f packages/db/Dockerfile -t ofertahub-migrator .
# Run:                       docker run --rm -e DATABASE_URL=postgres://... ofertahub-migrator
# No credentials or app .env files are baked in; the platform injects DATABASE_URL.

FROM oven/bun:1 AS builder
WORKDIR /app

COPY package.json bun.lock bunfig.toml turbo.json ./
COPY apps ./apps
COPY packages ./packages

# Scripts skipped: the migrator needs no varlock codegen or app env files.
RUN --mount=type=cache,target=/root/.bun/install/cache \
	bun install --frozen-lockfile --ignore-scripts

# Single self-contained file (drizzle-orm + pg + zod bundled in).
RUN cd packages/db && bun run build:migrator

FROM oven/bun:1-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/packages/db/dist/migrate.js ./dist/migrate.js
# The bundle resolves `../migrations` relative to dist/.
COPY --from=builder /app/packages/db/src/migrations ./migrations

USER bun
CMD ["bun", "dist/migrate.js"]
