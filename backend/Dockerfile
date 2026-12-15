# Production image for the backend (NestJS + Prisma + Discord gateway).
# Build context: backend/. Used by docker-compose.coolify.yml.

FROM node:22.23.4-bookworm-slim@sha256:de170b39439eb0e5a3444ad7d60b015614a381e10fecae2e30ec9e735122f38d AS base
# Prisma's query engine needs OpenSSL.
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Compile TypeScript with the dev dependencies.
FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx prisma generate && npm run build

# Production dependencies only, plus the generated Prisma client.
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY prisma ./prisma
RUN npx prisma generate

FROM base
ENV NODE_ENV=production
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
COPY --chown=node:node prisma ./prisma
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3001/health/ready').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
# The repo has no migration files (prisma/.gitignore drops them). data-minimization.sql is idempotent: it
# drops messages.media and clears stored message text, then `db push` syncs the rest and still
# refuses any other change that would lose data.
CMD ["sh", "-c", "npx prisma db execute --file prisma/data-minimization.sql --schema prisma/schema.prisma && npx prisma db push --skip-generate && exec node dist/main"]
