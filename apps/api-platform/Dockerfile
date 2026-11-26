FROM oven/bun:1 AS builder
WORKDIR /app

COPY . .
RUN --mount=type=secret,id=platform_env,target=/app/apps/platform/.env.local --mount=type=secret,id=api_platform_env,target=/app/apps/api-platform/.env.local --mount=type=secret,id=api_auth_env,target=/app/apps/api-auth/.env.local --mount=type=cache,target=/root/.bun/install/cache bun install

ENV NODE_ENV=production
RUN --mount=type=secret,id=platform_env,target=/app/apps/platform/.env.local --mount=type=secret,id=api_platform_env,target=/app/apps/api-platform/.env.local --mount=type=secret,id=api_auth_env,target=/app/apps/api-auth/.env.local cd apps/api-platform && bun run build

FROM oven/bun:1 AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app /app

EXPOSE 3000

WORKDIR /app/apps/api-platform
CMD ["bun", "dist/index.mjs"]
