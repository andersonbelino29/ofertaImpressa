FROM oven/bun:1 AS builder
WORKDIR /app

COPY package.json bun.lock bunfig.toml turbo.json ./
COPY apps ./apps
COPY packages ./packages

RUN --mount=type=cache,target=/root/.bun/install/cache \
	bun install --frozen-lockfile --ignore-scripts

ENV NODE_ENV=production
RUN --mount=type=secret,id=worker_env,target=/app/apps/worker/.env.local \
	bunx varlock codegen --path ./apps/worker/ \
	&& cd apps/worker && bun run build

FROM oven/bun:1-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json /app/bun.lock ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/worker/package.json ./apps/worker/package.json
COPY --from=builder /app/apps/worker/.env.schema ./apps/worker/.env.schema
COPY --from=builder /app/apps/worker/dist ./apps/worker/dist

WORKDIR /app/apps/worker
USER bun
CMD ["bun", "dist/index.mjs"]
