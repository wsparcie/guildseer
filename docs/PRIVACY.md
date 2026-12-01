# Guildseer: Privacy Policy

Guildseer is a Discord bot that records activity on Discord servers for the people who
run those servers, and shows it on a private dashboard. This policy explains what is
collected, why, how long it is kept, and how to delete it.

## Data controller

The operator of the Guildseer bot (the person who runs the bot and the dashboard).

Contact: [privacy@ksztabert.eu](mailto:privacy@ksztabert.eu).

## What we collect

For each server Guildseer is invited to, it records:

- **Users**: Discord user id, username/tag, avatar, current status, custom status and
  activity (e.g. the game or app someone is using), plus a log of when those fields
  change.
- **Memberships**: which users are members of a server, when they joined, and their
  roles.
- **Messages**: message id, author, channel, timestamp and attachment metadata. The
  text content is stored only if a server admin opts in (off by default).
- **Voice states**: channel, mute/deafen state, camera and streaming state, with a
  timestamp.
- **Servers**: name, description, channels and roles, with a log of changes.
- **AI memory**: a per-member, per-server note store and short conversation history,
  used only by the AI assistant. Server notes are set by the server admins via `/config`.

The bot uses the Discord privileged intents `MessageContent`, `GuildPresences` and
`GuildMembers` for this purpose. It never sells data, never shares it with third
parties, and only uses it to show activity analytics and AI summaries to the server's
own administrators.

## Why we collect it

To let the administrators of a server see its activity (messages, voice time, peak
hours), member growth, and AI summaries of what happened, on a private dashboard.

## Legal basis

The legitimate interest of a server's community in running and moderating it (GDPR
art. 6(1)(f)); for dashboard sign-in and security logging, art. 6(1)(b) and (f).

## Who can see it

Only the administrators of a server can see that server's data, on the dashboard at
`guildseer.ksztabert.eu`. The dashboard login reads, from Discord, which servers you manage,
and every query is scoped to those servers. Message contents are visible only to the
server's administrators (the "Live" dashboard view).

## Retention

- Messages (records and, if enabled, text): **365 days** by default, configurable per
  server by the admins (1 to 365 days) via `/config retention`. Text is off by default
  and stored only if an admin opts in.
- AI conversation memory: **30 days**.
- Voice states: **7 days**.
- Change logs: **14 days**.
- User / guild / membership records: kept while the bot is on the server.

A cleanup job runs daily and deletes data older than these limits.

## Your choices

- `/privacy`: see this summary in Discord.
- `/forget-me`: delete all of your data on that server and stop being tracked there.
- `/forget`: clear the AI's memory of your conversations and notes on that server.
- When Guildseer is removed from a server, **all** of that server's data is deleted.

## Where the data lives

In a self-hosted PostgreSQL/TimescaleDB database and a Redis cache, operated by the
data controller. Data is not transferred outside that infrastructure (except to Google
Gemini for the AI summaries; see below).

## Recipients

- **Discord**: the source of the data and the platform the bot runs on.
- **Google Gemini**: only for AI features: aggregated activity numbers and, when
  asked, your notes. It does not send message contents. If the AI is disabled
  (`GEMINI_API_KEY` unset), nothing is sent.
- **Cloudflare**: carries the dashboard traffic and keeps network, security and access
  logs that include IP addresses.

Nothing is sold, and there are no analytics or advertising trackers.

## Contact / complaints

Contact the data controller at [privacy@ksztabert.eu](mailto:privacy@ksztabert.eu) to
access, correct or delete your data, or to object to its use. You may also complain to
the Prezes Urzędu Ochrony Danych Osobowych, ul. Stawki 2, 00-193 Warszawa,
[uodo.gov.pl](https://uodo.gov.pl).

Last updated: 29 November 2026
