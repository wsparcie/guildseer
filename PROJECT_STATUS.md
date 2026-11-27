# SOGGA — Status

A private Discord analytics bot for communities you run. NestJS + Necord backend
(Discord gateway, slash commands, Gemini AI), Prisma + PostgreSQL/TimescaleDB, Redis,
and a Next.js dashboard behind Discord OAuth.

## Architecture

- One PostgreSQL database with TimescaleDB (not three): current-state tables
  (`users`, `guilds`, `user_guilds`) for change detection, hypertables for history
  (`messages`, `voice_states`, `user_logs`, `guild_logs`, `user_guild_logs`), and the
  AI tables (`guild_profiles`, `guild_notes`, `user_notes`, `ai_messages`,
  `privacy_opt_outs`).
- Redis for live caches and AI rate limits.
- Deployed on Coolify from `docker-compose.coolify.yml`; only the frontend publishes a
  port (3000). There is no Kubernetes.

## Access control (multi-tenant)

The dashboard login reads, from Discord's OAuth `guilds` scope, which servers you
manage, and stores that set in the session. Every `/api` query is scoped to those
guilds, so one admin can never read another community's data.

## Public pages

The frontend serves a public landing page at `/` (what SOGGA tracks, privacy promise,
"Sign in" and "Add to Discord" when `NEXT_PUBLIC_DISCORD_CLIENT_ID` is set) plus
`/privacy` and `/terms`. The dashboard is at `/dashboard`, behind the Discord login.

The guild view includes the activity rhythm, an hour-by-weekday heatmap, member growth
(joins/leaves) and top channels/voice, and the AI summary sees the heatmap and growth.

## Privacy

- Retention: messages 30 days (per-server configurable via `/config retention`),
  voice 7 days, change logs 14 days, AI memory 30 days, membership events 90 days.
  Cleanup runs daily at 02:00.
- `/privacy` explains what is stored; `/forget-me` deletes a member's data and stops
  tracking them; `/forget` clears the AI's memory.
- Removing the bot from a server deletes that server's data.
- `docs/PRIVACY.md` and `docs/TERMS.md` are the policy/terms to serve for Discord
  verification.

## Remaining work (see the project brief)

- Dashboard polish: a Discord `/setup` wizard (per-guild settings are editable in the
  dashboard now) and live WebSocket updates (or keep the 10 s polling claim).
- Operations: verify a backup/restore round-trip in the deployment environment with a
  matching `pg_dump` (the scripts are in `scripts/`), an outside probe against
  `/health/ready` plus alerting, CI making lint/typecheck blocking, dependency scanning.

## Storage

TimescaleDB compression runs in the background on chunks older than 7 days (messages,
which still holds content at rest) and 3 days (voice states). Recent writes always land
in the newest uncompressed chunk, so ingestion is unaffected.

A continuous aggregate (`guild_daily_message_counts`) keeps per-guild daily message
counts past the raw retention window, so long-term trends survive without keeping any
message content. It refreshes only the last two days, so older buckets are not
recomputed after the raw rows are deleted.
- Exposure: Cloudflare tunnel + Access in front of the dashboard, then a pentest.

The README.md is the project brief; `CLAUDE.md` documents the code for contributors.
