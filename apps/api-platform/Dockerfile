FROM oven/bun:1 AS builder
WORKDIR /app

COPY package.json bun.lock bunfig.toml turbo.json ./
COPY apps ./apps
COPY packages ./packages

# Skip root postinstall (varlock for every app); generate only this app below.
RUN --mount=type=cache,target=/root/.bun/install/cache \
	bun install --frozen-lockfile --ignore-scripts

ENV NODE_ENV=production
RUN --mount=type=secret,id=api_platform_env,target=/app/apps/api-platform/.env.local \
	bunx varlock codegen --path ./apps/api-platform/ \
	&& cd apps/api-platform && bun run build

FROM oven/bun:1-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Runtime needs workspace layout for node_modules symlinks + varlock schema.
COPY --from=builder /app/package.json /app/bun.lock ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/api-platform/package.json ./apps/api-platform/package.json
# Workspace links (elysia, varlock, …) live here → ../../../node_modules/.bun
COPY --from=builder /app/apps/api-platform/node_modules ./apps/api-platform/node_modules
COPY --from=builder /app/apps/api-platform/.env.schema ./apps/api-platform/.env.schema
# varlock/auto-load regenerates src/env.ts if missing; bake it in (USER bun can't mkdir).
COPY --from=builder --chown=bun:bun /app/apps/api-platform/src/env.ts ./apps/api-platform/src/env.ts
COPY --from=builder /app/apps/api-platform/dist ./apps/api-platform/dist

EXPOSE 3000
WORKDIR /app/apps/api-platform
USER bun
CMD ["bun", "dist/index.mjs"]
