# CLAUDE.md

SOGGA Bot is a Discord bot that archives guild/user/message/voice activity into databases and exposes it through a REST API and a dashboard.

- `backend/` – NestJS (Fastify) app: Discord gateway and slash commands (necord/discord.js), Prisma + PostgreSQL/TimescaleDB, Redis cache, Discord OAuth dashboard login, Gemini AI, Swagger. Modules live in `backend/src/modules/` (`ai`, `analytics`, `api`, `auth`, `database`, `discord`).
- `frontend/` – Next.js 15 dashboard (React 19, Tailwind v4, muted Gotham/Arkham night theme) consuming the backend `/api` endpoints; Next rewrites `/api` and `/auth` to the backend.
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

- Production runs on Coolify from `docker-compose.coolify.yml`: `backend` (built from `backend/Dockerfile`), `frontend` (`frontend/Dockerfile`), TimescaleDB and Redis. Only the frontend publishes a port (3000, behind NPM as guildseer.ksztabert.eu); the API needs a dashboard session (Discord OAuth with the `identify guilds` scope, scoped to the guilds the user manages).
- `npm run build` must emit `dist/main.js`; `tsconfig.build.json` excludes `docs/` and `generated/` for that reason.
- On start the container runs `prisma db push` (there are no migration files in the repo), then `node dist/main`.
- Secrets (`DISCORD_TOKEN`, `POSTGRES_PASSWORD`, `JWT_SECRET`, `DISCORD_CLIENT_SECRET`, `GEMINI_API_KEY`) live in Coolify's environment variables (runtime only), never in the repo.

## Frontend style

- The dashboard is a quiet Gotham night ("Arkham Archive"): teal-black surfaces like wet stone, moonlit text, oxidised-copper (patina) for data and warm lamplight (amber) as the single accent, modelled on comic art of Arkham's gates in the rain. It is meant to be calm and readable: no comic idioms, mascots, catchphrases or decorative quotes. It replaced a Joker comic-book skin, which replaced an NES.css retro skin; there is no theme switch and no NES.css any more.
- The design system lives in `src/app/globals.css`: Tailwind v4 (`@import "tailwindcss"`, preflight included) with `@theme` tokens, then plain component classes in `@layer components`: `.panel` / `.panel-head` / `.panel-title`, `.stat` (tone via the `--tone` CSS var), `.eyebrow` (small uppercase label), `.wordmark`, `.btn` / `.btn-primary` / `.btn-quiet` (a toggle uses `aria-pressed="true"` for the selected look), `.tab` (selected via `aria-current="page"`), `.field` (inputs), `.meter` (native `<progress>`, `is-success|warning|error|neutral`), `.data-table`, `.chip` (+ `is-toned` takes its border from the text colour), `.note` (AI text), `.rule`, `.spinner`, `.live-dot`, `.scrollbox`. Use those plus Tailwind utilities for layout.
- Palette tokens (`@theme`): surfaces `night` / `surface` / `surface-2` / `surface-3`, borders `line` / `line-strong`, text `fg` / `fg-muted` / `fg-faint`, accents `lamp` (+ `-dim`, selection/focus/primary), `patina` (+ `-dim`, data, links, default meters), `moss` (online/success), `crimson` (dnd/danger), `ash` (offline/neutral). Names avoid Tailwind's default palette (`teal`, `slate`).
- Fonts are self-hosted (`public/fonts/`, declared with `@font-face` in `globals.css`): Inter (`font-sans`, everything you read; use `tabular-nums` for figures) and Cinzel (`font-display`, only the wordmark and panel titles; never for user content, since it has no lowercase). They are not fetched from Google, so the build is deterministic.
- `Backdrop.tsx` (rendered in `layout.tsx`, server component) is the fixed scene behind every page: an SVG skyline anchored to the bottom (distant city, an asylum with lit windows, searchlights, fog, a wrought-iron fence and a lamplit gate; shapes from a fixed seed) plus CSS on `.backdrop` (sky gradient, moonlight glow, faint rain, vignette). It sits at `z-index: -1`, so `body` must not get a background (the night colour is on `html`). Panels are near-opaque so text stays readable; the dashboard keeps a bottom padding so the skyline shows at the end of the page.
- Shared building blocks are in `src/components/ui.tsx` (`Panel` with an optional `aside` for the title row, `StatTile`, `StatusBadge`, `Meter`, `Avatar`, `RowButton`, `RoleList`, `Loading`...), one file per view in `src/components/views/`. `Emblem.tsx` is the line-drawn gate mark. Charts (`ActivityChart`, `RhythmCharts`) share `CHART` colours and `chartTooltip` from `ActivityChart.tsx`.
- Copy: plain and short. The UI never shows the name "SOGGA": the brand is "Arkham Archive" (header "Arkham Archive / Discord activity", tab title "Arkham Archive"), login "Restricted access. Sign in with an authorised Discord account." / "Sign in with Discord", a crashed view says "This view failed to load". Keep new UI text in that tone.
- AI in the UI: `AiSummary` (backend `/api/guilds/:id/summary` + `/api/ai/status`, Gemini) renders on the Overview, Guilds and Users views as an "AI summary" panel; the model name sits in the title row, the text in a `.note`.
- No shadcn/ui, Radix or icon libraries; icons are inline SVG.

## Bot features (see README.md)

- Commands are Necord classes in `modules/discord/`: `discord.commands.ts` (/help, /ping, /stats, /top, /activity), `ai.commands.ts` (/ask, /summary, /forget), `config.commands.ts` (/config group, Manage Server), `privacy.commands.ts` (/privacy, /forget-me), `setup.commands.ts` (/setup buttons, Manage Server), `ai.listener.ts` (answers @mentions). Texts come from `messages.ts` in the server's language (pl/en); `widgets.ts` draws text charts for embeds.
- `modules/analytics/activity.service.ts`: all activity aggregates (raw SQL on the hypertables, Polish time). Counts only: never return message contents from here. `test/ai-integration.ts` checks the SQL against a real PostgreSQL.
- Member growth: `guildMemberAdd`/`guildMemberRemove` write a `membership_events` row (join/leave) and set/clear `UserGuild.leftAt` (soft leave), so member counts stay current and `ActivityService.memberTrend` shows joins/leaves per day.
- `modules/database/write-buffer.service.ts`: message and voice rows are buffered and written with `createMany` every 2 s; the queue is bounded (5000) and drops the oldest row under a flood, so a busy server cannot exhaust memory or do one write per event.
- `modules/ai/`: Gemini over REST (`gemini.client.ts`, no SDK), tools for the model (`ai-tools.ts`), prompts, per-member memory (`ai_messages`, `user_notes`) and per-server profile and notes (`guild_profiles`, `guild_notes`).
- Rules the AI tools enforce: read-only and bound to the asking server; another member's data needs Manage Server (same as /activity); server notes need Manage Server. Keep these when adding tools.
- AI is optional: without `GEMINI_API_KEY` everything else works and the AI commands say so. Limits in Redis: 10 AI requests per member per 10 minutes, plus per-member, per-guild and global daily budgets (`AI_USER_DAILY_LIMIT`, `AI_GUILD_DAILY_LIMIT`, `AI_GLOBAL_DAILY_LIMIT`) and an `AI_KILL_SWITCH`. The tools are read-only and fixed to the asking guild (arguments cannot change that); the prompts tell the model that notes and member text are data, not instructions.

- Access tiers (dashboard): the OAuth `guilds` scope produces `adminGuilds` (owner / Manage Server) and `guilds` (admins plus moderators). Aggregate routes use the read set; member data, message content, settings, export and delete require the admin set. The frontend hides the Users/Live tabs and the settings/export/delete controls for non-admins.
- Live view: the guild view subscribes to an SSE stream (`GET /api/guilds/:id/live`, 10 s) for live counts. WebSocket is not reachable through the single-port Next proxy, so SSE is used; the rest of the dashboard still polls.

## Code style

- TypeScript, Prettier (`backend/.prettierrc`: single quotes, trailing commas) and ESLint. Run `npm run format` / `npm run lint` in `backend/`.
- NestJS conventions: `@Injectable()` services with constructor injection, one module per feature folder, `*.service.ts` / `*.controller.ts` / `*.module.ts` naming.
- Import Prisma model types from `@prisma/client` (generated into `node_modules` by `npm run db:generate` from `prisma/schema.prisma`). `backend/generated/prisma` is an old client generated from an earlier schema; nothing imports it and the Docker build leaves it out.
