FROM oven/bun:1 AS builder
WORKDIR /app

COPY . .
RUN --mount=type=secret,id=platform_env,target=/app/apps/platform/.env.local --mount=type=secret,id=api_platform_env,target=/app/apps/api-platform/.env.local --mount=type=secret,id=api_auth_env,target=/app/apps/api-auth/.env.local --mount=type=cache,target=/root/.bun/install/cache bun install

ENV NODE_ENV=production
RUN --mount=type=secret,id=worker_env,target=/app/apps/worker/.env.local --mount=type=secret,id=api_platform_env,target=/app/apps/api-platform/.env.local --mount=type=cache,target=/root/.bun/install/cache cd apps/worker && bun run build

FROM oven/bun:1 AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app /app

WORKDIR /app/apps/worker
CMD ["bun", "dist/index.mjs"]
