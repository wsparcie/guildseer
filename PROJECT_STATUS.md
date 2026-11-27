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

## Privacy

- Retention: messages 30 days (per-server configurable via `/config retention`),
  voice 7 days, change logs 14 days, AI memory 30 days. Cleanup runs daily at 02:00.
- `/privacy` explains what is stored; `/forget-me` deletes a member's data and stops
  tracking them; `/forget` clears the AI's memory.
- Removing the bot from a server deletes that server's data.
- `docs/PRIVACY.md` and `docs/TERMS.md` are the policy/terms to serve for Discord
  verification.

## Remaining work (see the project brief)

- AI budget (per-guild caps, kill switch), prompt-injection hardening and tests.
- Dashboard polish: real charts, a landing page, CSV/JSON export and "delete my data".
- Operations: backups with tested restore, monitoring/alerting, CI making lint/typecheck
  blocking, dependency scanning.
- Exposure: Cloudflare tunnel + Access in front of the dashboard, then a pentest.

The README.md is the project brief; `CLAUDE.md` documents the code for contributors.
