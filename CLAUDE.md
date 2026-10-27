# CLAUDE.md

SOGGA Bot is a Discord bot that archives guild/user/message/voice activity into databases and exposes it through a REST API and a dashboard.

- `backend/` – NestJS (Fastify) app: Discord gateway (necord/discord.js), Prisma + PostgreSQL (main/latest/live DBs), Redis cache, JWT/Discord OAuth auth, Swagger. Modules live in `backend/src/modules/` (`api`, `auth`, `database`, `discord`, `strategies`).
- `frontend/` – Next.js dashboard (React, Tailwind) consuming the backend `/api` endpoints.
- `docker-compose.yml` – local infrastructure. Other `*.md` files at the root are planning notes.

Note: `.github/copilot-instructions.md` does not exist in this repo, so this file is based on the code and `package.json` files.

## Install

```bash
make install            # backend: npm ci
cd frontend && npm ci   # frontend
cp backend/.env.example backend/.env   # then fill in values (Discord token, DB URLs, Redis, JWT secret)
cd backend && npm run db:generate      # generate the Prisma client
```

## Run

```bash
cd backend && npm run start:dev    # backend with watch (default port 3001)
cd frontend && npm run dev         # frontend
```

## Test

```bash
make test    # runs all backend unit tests (Jest + ts-jest)
```

- Unit tests are `backend/src/**/*.spec.ts`, colocated with the code; mock Prisma/Redis/JWT with plain objects (see `api.service.spec.ts`).
- `npm run test:e2e` in `backend/` needs a full app with databases and is not part of `make test`.

## Deploy

- Production runs on Coolify from `docker-compose.coolify.yml`: `backend` (built from `backend/Dockerfile`), TimescaleDB and Redis. It has no published ports and no domain until the API has authentication.
- `npm run build` must emit `dist/main.js`; `tsconfig.build.json` excludes `docs/` and `generated/` for that reason.
- On start the container runs `prisma db push` (there are no migration files in the repo), then `node dist/main`.
- Secrets (`DISCORD_TOKEN`, `POSTGRES_PASSWORD`) live in Coolify's environment variables, never in the repo.

## Code style

- TypeScript, Prettier (`backend/.prettierrc`: single quotes, trailing commas) and ESLint. Run `npm run format` / `npm run lint` in `backend/`.
- NestJS conventions: `@Injectable()` services with constructor injection, one module per feature folder, `*.service.ts` / `*.controller.ts` / `*.module.ts` naming.
- Import Prisma model types from `@prisma/client` (generated into `node_modules` by `npm run db:generate` from `prisma/schema.prisma`). `backend/generated/prisma` is an old client generated from an earlier schema; nothing imports it and the Docker build leaves it out.
