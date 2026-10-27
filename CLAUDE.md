# CLAUDE.md

SOGGA Bot is a Discord bot that archives guild/user/message/voice activity into databases and exposes it through a REST API and a dashboard.

- `backend/` – NestJS (Fastify) app: Discord gateway (necord/discord.js), Prisma + PostgreSQL (main/latest/live DBs), Redis cache, JWT/Discord OAuth auth, Swagger. Modules live in `backend/src/modules/` (`api`, `auth`, `database`, `discord`, `strategies`).
- `frontend/` – Next.js 15 dashboard (React 19, Tailwind v4, NES.css) consuming the backend `/api` endpoints; Next rewrites `/api` and `/auth` to the backend.
- `docker-compose.yml` – local infrastructure. `README.md` is the project brief (stack, style, data model, planned features); the other `*.md` files at the root are planning notes.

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

- Production runs on Coolify from `docker-compose.coolify.yml`: `backend` (built from `backend/Dockerfile`), `frontend` (`frontend/Dockerfile`), TimescaleDB and Redis. Only the frontend publishes a port (3000, behind NPM as sogga.wsparcie.dev); the API needs a dashboard session (Discord OAuth, `ADMIN_DISCORD_IDS` only).
- `npm run build` must emit `dist/main.js`; `tsconfig.build.json` excludes `docs/` and `generated/` for that reason.
- On start the container runs `prisma db push` (there are no migration files in the repo), then `node dist/main`.
- Secrets (`DISCORD_TOKEN`, `POSTGRES_PASSWORD`, `JWT_SECRET`, `DISCORD_CLIENT_SECRET`) live in Coolify's environment variables (runtime only), never in the repo.

## Frontend style

- Retro NES look, as the README's STYLE section asks: NES.css 2.3.0, its `nes-core.min.css` (no character icons) imported into Tailwind's `base` layer in `globals.css`, so Tailwind utilities always override it. Use NES classes (`nes-container is-dark with-title`, `nes-btn`, `nes-progress`, `nes-table is-dark`, `nes-input is-dark`, `nes-text`) plus Tailwind for layout.
- Fonts via `next/font` in `layout.tsx`: Press Start 2P for headings and buttons (`font-pixel`), VT323 for text and data (`font-terminal`). Colours are the `nes-*` tokens in `@theme` (`text-nes-primary`, `bg-nes-success`...).
- Shared building blocks are in `src/components/retro.tsx` (Panel, StatTile, StatusBadge, Meter, PixelAvatar, RowButton...), one file per view in `src/components/views/`, and the README logo is drawn as SVG pixels in `PixelLogo.tsx`.
- No shadcn/ui, Radix or icon libraries.

## Code style

- TypeScript, Prettier (`backend/.prettierrc`: single quotes, trailing commas) and ESLint. Run `npm run format` / `npm run lint` in `backend/`.
- NestJS conventions: `@Injectable()` services with constructor injection, one module per feature folder, `*.service.ts` / `*.controller.ts` / `*.module.ts` naming.
- Import Prisma model types from `@prisma/client` (generated into `node_modules` by `npm run db:generate` from `prisma/schema.prisma`). `backend/generated/prisma` is an old client generated from an earlier schema; nothing imports it and the Docker build leaves it out.
