FROM oven/bun:1 AS builder
WORKDIR /app

COPY package.json bun.lock bunfig.toml turbo.json ./
COPY apps ./apps
COPY packages ./packages

RUN --mount=type=cache,target=/root/.bun/install/cache \
	bun install --frozen-lockfile --ignore-scripts

ENV NODE_ENV=production
RUN --mount=type=secret,id=api_auth_env,target=/app/apps/api-auth/.env.local \
	bunx varlock codegen --path ./apps/api-auth/ \
	&& cd apps/api-auth && bun run build

FROM oven/bun:1-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json /app/bun.lock ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/api-auth/package.json ./apps/api-auth/package.json
# Workspace links (elysia, varlock, …) live here → ../../../node_modules/.bun
COPY --from=builder /app/apps/api-auth/node_modules ./apps/api-auth/node_modules
COPY --from=builder /app/apps/api-auth/.env.schema ./apps/api-auth/.env.schema
# varlock/auto-load regenerates src/env.ts if missing; bake it in (USER bun can't mkdir).
COPY --from=builder --chown=bun:bun /app/apps/api-auth/src/env.ts ./apps/api-auth/src/env.ts
COPY --from=builder /app/apps/api-auth/dist ./apps/api-auth/dist

EXPOSE 3002
WORKDIR /app/apps/api-auth
USER bun
CMD ["bun", "dist/index.mjs"]
