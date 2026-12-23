FROM node:24-slim AS builder
COPY --from=oven/bun:1 /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app

COPY package.json bun.lock bunfig.toml turbo.json ./
COPY apps ./apps
COPY packages ./packages

RUN --mount=type=cache,target=/root/.bun/install/cache \
	bun install --frozen-lockfile --ignore-scripts

ARG NEXT_PUBLIC_SERVER_URL
ENV NEXT_PUBLIC_SERVER_URL=${NEXT_PUBLIC_SERVER_URL}
ENV NODE_ENV=production
RUN --mount=type=secret,id=admin_env,target=/app/apps/admin/.env.local \
	bun x varlock codegen --path ./apps/admin/ \
	&& cd apps/admin && bun run build \
	&& rm -f .next/standalone/.env* .next/standalone/apps/admin/.env*
RUN mkdir -p apps/admin/public

FROM node:24-slim AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/apps/admin/.next/standalone ./
COPY --from=builder /app/apps/admin/.next/static ./apps/admin/.next/static
COPY --from=builder /app/apps/admin/public ./apps/admin/public
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/admin/.env.schema ./apps/admin/.env.schema

ENV HOSTNAME=0.0.0.0
ENV PORT=3003
EXPOSE 3003

WORKDIR /app/apps/admin
CMD ["node", "--import", "varlock/auto-load", "server.js"]