FROM node:24-slim AS builder
COPY --from=oven/bun:1 /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app

COPY package.json bun.lock bunfig.toml turbo.json ./
COPY apps ./apps
COPY packages ./packages

RUN --mount=type=cache,target=/root/.bun/install/cache \
	bun install --frozen-lockfile --ignore-scripts

ARG NEXT_PUBLIC_SERVER_URL
ARG NEXT_PUBLIC_AUTH_URL
ENV NEXT_PUBLIC_SERVER_URL=${NEXT_PUBLIC_SERVER_URL}
ENV NEXT_PUBLIC_AUTH_URL=${NEXT_PUBLIC_AUTH_URL}
ENV NODE_ENV=production
RUN --mount=type=secret,id=platform_env,target=/app/apps/platform/.env.local \
	bun x varlock codegen --path ./apps/platform/ \
	&& cd apps/platform && bun run build \
	&& rm -f .next/standalone/.env* .next/standalone/apps/platform/.env*
# standalone output excludes public/; ensure it exists so the runner copy never fails
RUN mkdir -p apps/platform/public

FROM node:24-slim AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/apps/platform/.next/standalone ./
COPY --from=builder /app/apps/platform/.next/static ./apps/platform/.next/static
COPY --from=builder /app/apps/platform/public ./apps/platform/public
# auto-load needs the Varlock CLI and its installed dependencies.
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/platform/.env.schema ./apps/platform/.env.schema

ENV HOSTNAME=0.0.0.0
ENV PORT=3001
EXPOSE 3001

WORKDIR /app/apps/platform
CMD ["node", "--import", "varlock/auto-load", "server.js"]
