# CLAUDE.md

SOGGA Bot is a Discord bot that archives guild/user/message/voice activity into databases and exposes it through a REST API and a dashboard.

- `backend/` – NestJS (Fastify) app: Discord gateway and slash commands (necord/discord.js), Prisma + PostgreSQL/TimescaleDB, Redis cache, Discord OAuth dashboard login, Gemini AI, Swagger. Modules live in `backend/src/modules/` (`ai`, `analytics`, `api`, `auth`, `database`, `discord`).
- `frontend/` – Next.js 15 dashboard (React 19, Tailwind v4, Joker comic-book theme) consuming the backend `/api` endpoints; Next rewrites `/api` and `/auth` to the backend.
- `docker-compose.yml` – local infrastructure. `README.md` is the project brief (stack, style, data model, features, commands, privacy rules); the other `*.md` files at the root are planning notes.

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
- Secrets (`DISCORD_TOKEN`, `POSTGRES_PASSWORD`, `JWT_SECRET`, `DISCORD_CLIENT_SECRET`, `GEMINI_API_KEY`) live in Coolify's environment variables (runtime only), never in the repo.

## Frontend style

- The dashboard uses a Joker comic-book skin ("Why So Serious?"): loud pop-art colours (Joker purple + acid green, hot magenta, comic red), thick black ink outlines, hard offset "sticker" shadows, Ben-Day halftone dots and a Bangers display face. It replaced an earlier NES.css retro skin (and a short-lived Arkham/Batman variant); there is no theme switch.
- The design system lives in `src/app/globals.css`. Tailwind v4 `@theme` defines the fonts and palette, then a `@layer components` block re-skins NES.css 2.3.0. NES.css is still imported (`nes-core.min.css`, no character icons) into Tailwind's `base` layer, but only for Bootstrap Reboot: every NES class the markup uses (`nes-container`, `nes-btn`, `nes-progress`, `nes-table is-dark`, `nes-input is-dark`, `nes-text`) is fully overridden by that block and is now just a styling hook. Re-pointing the `nes-*` tokens is deliberate, so components that still use `text-nes-muted` / `bg-nes-bg` inherit the look without edits. Use those classes plus Tailwind for layout; never rely on NES.css's own 8-bit appearance.
- Palette tokens (`@theme`), kept by name but repointed to the comic palette: `void` / `abyss` / `steel-900..700` are aubergine surfaces, `steel-600/500` are near-black ink (so `border-steel-500` reads as an outline), `ash` / `bone` / `ivory` are text; `hazard` (+ `-hi` / `-dim`) = acid green (the main accent: selected, titles, corner brackets), `ion` (+ `-dim`) = Joker purple (data, links, meters), `toxic` green, `blood` comic red, `violet` hot magenta, `pow` comic yellow, `ink` outline black.
- Fonts via `next/font` in `layout.tsx`: Bangers (`font-display` — headings, buttons, labels), Comic Neue (`font-hud` — body and data); CSS vars `--font-bangers` / `--font-comic`. `font-pixel` / `font-terminal` are kept as aliases so older class names still resolve.
- Comic idioms in `globals.css`: `--comic-border` (3px solid ink), `--comic-shadow` (hard black offset, no blur), rotated green title tabs, pill progress gauges, white inked input boxes, a Ben-Day `body::before` dot overlay, plus `.halftone`, `.hazard-tape` (green/black), `.scan-rule` (green→purple→magenta sweep), `.pulse-alert` (magenta), `.hud-label`, `.speech-bubble` (the AI's lines, with a left tail) and `.sticker` (rotated comic badge). Animations respect `prefers-reduced-motion`.
- Shared building blocks are in `src/components/retro.tsx` (`Panel`, `StatTile`, `StatusBadge`, `Meter`, `PixelAvatar`, `RowButton`, `RoleList`...), one file per view in `src/components/views/`. `PixelLogo.tsx` is a Joker playing-card crest (SVG, grinning clown face); `PixelAvatar` is an ink-framed image. Charts (`ActivityChart`, `RhythmCharts`) use the purple/green palette with a comic-sticker tooltip.
- Branding copy: header "Why So Serious? / Clown Prince Analytics", login "Why So Serious? / Join With Discord / Awaiting the punchline...", a crashed view shows a "Kapow!" panel; keep that playful Joker tone for new UI text.
- AI in the UI: `AiSummary` (backend `/api/guilds/:id/summary` + `/api/ai/status`, Gemini) renders on the Overview, Guilds and Users views — the Joker "reads the room" from a `.speech-bubble` with the model on a `.sticker`. The backend AI already existed; this surfaces it in the dashboard.
- No shadcn/ui, Radix or icon libraries; icons are inline SVG or characters.

## Bot features (see README.md)

- Commands are Necord classes in `modules/discord/`: `discord.commands.ts` (/help, /ping, /stats, /top, /activity), `ai.commands.ts` (/ask, /summary, /forget), `config.commands.ts` (/config group, Manage Server), `ai.listener.ts` (answers @mentions). Texts come from `messages.ts` in the server's language (pl/en); `widgets.ts` draws text charts for embeds.
- `modules/analytics/activity.service.ts`: all activity aggregates (raw SQL on the hypertables, Polish time). Counts only: never return message contents from here. `test/ai-integration.ts` checks the SQL against a real PostgreSQL.
- `modules/ai/`: Gemini over REST (`gemini.client.ts`, no SDK), tools for the model (`ai-tools.ts`), prompts, per-member memory (`ai_messages`, `user_notes`) and per-server profile and notes (`guild_profiles`, `guild_notes`).
- Rules the AI tools enforce: read-only and bound to the asking server; another member's data needs Manage Server (same as /activity); server notes need Manage Server. Keep these when adding tools.
- AI is optional: without `GEMINI_API_KEY` everything else works and the AI commands say so. 10 AI requests per member per 10 minutes (Redis).

## Code style

- TypeScript, Prettier (`backend/.prettierrc`: single quotes, trailing commas) and ESLint. Run `npm run format` / `npm run lint` in `backend/`.
- NestJS conventions: `@Injectable()` services with constructor injection, one module per feature folder, `*.service.ts` / `*.controller.ts` / `*.module.ts` naming.
- Import Prisma model types from `@prisma/client` (generated into `node_modules` by `npm run db:generate` from `prisma/schema.prisma`). `backend/generated/prisma` is an old client generated from an earlier schema; nothing imports it and the Docker build leaves it out.
