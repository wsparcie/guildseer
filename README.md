```
 ▄▄▄▄▄▄▄ ▄▄▄▄▄▄▄ ▄▄▄▄▄▄▄ ▄▄▄▄▄▄▄ ▄▄▄▄▄▄
█       █       █       █       █      █
█  ▄▄▄▄▄█   ▄   █   ▄▄▄▄█   ▄▄▄▄█  ▄   █
█ █▄▄▄▄▄█  █ █  █  █  ▄▄█  █  ▄▄█ █▄█  █
█▄▄▄▄▄  █  █▄█  █  █ █  █  █ █  █      █
 ▄▄▄▄▄█ █       █  █▄▄█ █  █▄▄█ █  ▄   █
█▄▄▄▄▄▄▄█▄▄▄▄▄▄▄█▄▄▄▄▄▄▄█▄▄▄▄▄▄▄█▄█ █▄▄█
```

---

TECH STACK: (TypeScript)

backend: Node.js 22 + NestJS 11 (Fastify) + Necord (discord.js 14)

database: PostgreSQL 17 z TimescaleDB (hypertabele) + Prisma 6, Redis 7 (cache, limity)

frontend: React 19 + Next.js 15 (Tailwind v4)

devops: Docker + Coolify (Docker Compose), obrazy przypięte po digest, auto-deploy z Gitea (webhook)

profiling: Prometheus + Grafana (blackbox probe dashboardu), `/health` dla healthchecków

AI: Google Gemini (`gemini-2.5-flash`, function calling)

STYLE:

stonowany motyw Gotham / Arkham: ciemne turkusowo-grafitowe tło, światło latarni (bursztyn) jako akcent, patyna dla danych; czytelny Inter, Cinzel tylko w nagłówkach; w tle sylwetka azylu, brama i deszcz

DESCRIPTION:

Bot do discorda mający na celu monitorowanie i analizowanie aktywności i zmian na serwerach oraz zachowań i interakcji użytkowników. Sprawdza atrybuty każdego użytkownika i serwera pod kątem zmian i rejestruje je w bazie. Zarejestrowane dane są dostępne za pośrednictwem panelu webowego oraz za pomocą komend tworzących widgety ze statystykami, wykresami i podsumowaniami dla użytkowników oraz serwerów. Analizę zachowań i rutyny (kiedy, gdzie i czym zajmują się ludzie na serwerze) robi SI (Gemini) z dostępem do zebranych danych.

DATABASE:

Instances:

- jedna baza PostgreSQL z TimescaleDB: tabele z najnowszymi wartościami (users, guilds, user_guilds) do wykrywania zmian oraz hypertabele z historią (messages, voice_states, user_logs, guild_logs, user_guild_logs)
- Redis: cache wartości na żywo (30 s użytkownicy, 10 s gildia), podsumowań AI (30 min) i limity zapytań do AI
- retencja: wiadomości domyślnie 1 rok (`/config retention`), treść wiadomości domyślnie wyłączona (opt-in), stany głosowe 7 dni, logi zmian 14 dni, pamięć rozmów AI 30 dni, zdarzenia dołączeń/odejść 90 dni

Models:

- USERS, GUILDS, USER_GUILDS: najnowszy stan (z czasem zmiany każdego pola)
- MESSAGES, VOICE_STATES: zdarzenia (hypertabele)
- USER_LOGS, GUILD_LOGS, USER_GUILD_LOGS: historia zmian pól
- GUILD_PROFILES, GUILD_NOTES, USER_NOTES, AI_MESSAGES: ustawienia i pamięć AI

USER {

- id: value
- created: date
- tag: tag
- name: username+timestamp
- avatar: avatarname+link+timestamp
- status: (online/idle/dnd/offline)+timestamp
- customstatus: (true/false); text+timestamp
- activity: (activityname1+timestamp, activityname2+timestamp ....)
- guilds: (guild1, guild2 ...)

}

GUILD {

- id: value
- name: guildname+timestamp
- description: text+timestamp
- created: date
- textchannels: (textchannel1, textchannel2 ...)
- voicechannels: (voicechannel1, voicechannel2 ...)
- roles: (rolename1+timestamp, rolename2+timestamp ...)
- users: (user1, user2 ...)

}

USERGUILD {

- guildname: (name, timestamp)
- joined: date+timestamp
- roles: (role1, role2 ...)
- [
  TEXTCHANNEL {
- message: channelname+text+link+timestamp
- media: (true/false), medianame+link+timestamp
  }
  ]
- [
  VOICECHANNEL {
  channel: (true/false)+channelname+timestamp
  voice: (active/mute/deaf)+timestamp
  camera: (true/false)+timestamp
  stream: (true/false), streamname+timestamp
  }
  ]

}

GUILD_PROFILE {

- language: pl / en
- tone: friendly / formal / playful / concise
- aiEnabled: true / false
- aiChannels: (channel1, channel2 ...), pusto = każdy kanał
- notes: (note1+author+timestamp ...), czego AI nauczyło się o serwerze

}

USER_NOTE / AI_MESSAGE {

- notatki użytkownika (max 10) i ostatnie wiadomości rozmowy z AI, osobno dla każdego serwera

}

DASHBOARD: (https://guildseer.ksztabert.eu, logowanie przez Discord — widzisz tylko serwery, którymi zarządzasz)

- [x] zakres globalny: użytkownicy, gildie, statusy, najaktywniejsi, ostatnio widziani
- [x] zakres użytkowników: gildie użytkownika z rolami, aktywność 7 dni (wykresy), zmiany profilu, podsumowanie AI
- [x] zakres gildii: statystyki gildii, statystyki kanałów tekstowych, statystyki kanałów głosowych, rytm aktywności (godziny, dni tygodnia), wzrost członków (dołączenia/odejścia), członkowie, role, podsumowanie AI
- [x] zmiany na żywo: kto jest online, zmiany z ostatniej minuty, kanały głosowe, wiadomości z 5 minut
- [x] zakres gildii użytkownika i użytkowników gildii: statystyki użytkownika w gildii + podsumowanie AI
- [x] eksport statystyk gildii (CSV / JSON) i „usuń dane serwera" (z potwierdzeniem)
- [x] ustawienia serwera w dashboardzie: język, ton AI, zapis treści wiadomości, retencja, pomijanie NSFW, wykluczone kanały
- [x] transmisja na żywo (SSE, co 10 s) liczników aktywności na widoku gildii + wykres długoterminowy (z agregatu)
- [x] poziomy dostępu: administrator widzi wszystko, moderator tylko zagregowane statystyki

FEATURES:

- [x] integracja z Gemini AI z pamięcią dla każdego użytkownika korzystającego z interakcji: `/ask`, wzmianka `@Sogga`, odpowiedź na wiadomość bota kontynuuje rozmowę; pamięć osobno na każdym serwerze, `/forget` ją czyści
- [x] opisowe podsumowanie harmonogramów, działań i zachowań gildii i użytkowników z wykorzystaniem sztucznej inteligencji: `/summary [member]` i przycisk w dashboardzie
- [x] sztuczna inteligencja z dostępem do bazy danych i interfejsu API Discord: narzędzia (function calling) do statystyk serwera, rytmu aktywności, rankingu, aktywności członka, profilu Discord, kanałów i ról; tylko odczyt, tylko bieżący serwer
- [x] pomoc: `/help`
- [x] ping: `/ping` (gateway, odpowiedź, baza, Redis, uptime)
- [x] widget ze statystykami: `/stats [days] [public]` (wiadomości dziennie, pora dnia, kanały tekstowe i głosowe, trend), `/top [days]`, `/activity member`
- [x] dostosowane zachowanie dla każdej gildii na podstawie poprzednich interakcji: `/config` (język, ton, AI, kanały) i notatki o serwerze, które AI zapisuje z rozmów

COMMANDS:

| komenda | co robi | kto |
| --- | --- | --- |
| `/help` | lista komend | każdy |
| `/ping` | opóźnienia i czas działania | każdy |
| `/stats [days] [public]` | widget aktywności serwera, domyślnie widoczny tylko dla pytającego | każdy |
| `/top [days]` | ranking najaktywniejszych (bez pingowania) | każdy |
| `/activity member` | aktywność członka: wiadomości, pory, kanały, gry i aplikacje | Zarządzanie serwerem |
| `/ask question [private]` | pytanie do AI o serwer albo o cokolwiek | każdy |
| `@Sogga …` | to samo przez wzmiankę na kanale | każdy |
| `/summary [member]` | podsumowanie AI serwera, siebie albo (z uprawnieniem) innego członka | każdy |
| `/forget` | AI zapomina Twoją rozmowę i notatki na tym serwerze | każdy |
| `/privacy` | co bot o Tobie przechowuje i jak długo | każdy |
| `/forget-me` | usuń swoje dane na tym serwerze i przestań być śledzony | każdy |
| `/config show / language / tone / ai / channel / content / retention / nsfw / track-channel / forget-notes` | ustawienia bota na serwerze | Zarządzanie serwerem |
| `/setup` | kreator: język, AI, zapis treści, retencja (przyciski) | Zarządzanie serwerem |

PRIVACY:

- odpowiedzi komend i narzędzia AI nie pokazują treści wiadomości, tylko liczby (treść widać jedynie w widoku Live dashboardu, dostępnym dla administratorów)
- dashboard widzi tylko administrator danego serwera (logowanie przez Discord, zakres gildii), każdy widzi tylko serwery, którymi zarządza
- dane innego członka (`/activity`, `/summary member`, pytania do AI o kogoś) tylko z uprawnieniem Zarządzanie serwerem; o siebie może pytać każdy
- notatki o serwerze może zapisać tylko członek z uprawnieniem Zarządzanie serwerem
- limit: 10 zapytań do AI na osobę w 10 minut
- `/forget` usuwa rozmowę i notatki użytkownika, `/config forget-notes` notatki o serwerze
- `/forget-me` usuwa dane członka na serwerze i przestaje go śledzić; `/privacy` wyjaśnia co jest przechowywane i jak długo
- `/config content` (czy zapisywać treść wiadomości), `/config retention` (ile dni trzymać wiadomości, 1-365, domyślnie 365), `/config nsfw` i `/config track-channel` (pomiń kanały NSFW/wybrane kanały)
- usunięcie bota z serwera usuwa wszystkie dane tego serwera
- polityka prywatności i regulamin: `docs/PRIVACY.md`, `docs/TERMS.md`

CONFIGURATION: (zmienne środowiskowe w Coolify, tylko runtime)

- `DISCORD_TOKEN`, `DISCORD_DEVELOPMENT_GUILD_ID` (opcjonalnie: komendy od razu na wybranych serwerach)
- `POSTGRES_PASSWORD`
- `JWT_SECRET`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `PUBLIC_URL`: logowanie do dashboardu (zakres OAuth `identify guilds`)
- `GEMINI_API_KEY` (bez niego AI jest wyłączone, reszta działa), `GEMINI_MODEL` (domyślnie `gemini-2.5-flash`)
- `AI_KILL_SWITCH` (np. `true` wyłącza AI bez zmiany klucza), `AI_USER_DAILY_LIMIT` / `AI_GUILD_DAILY_LIMIT` / `AI_GLOBAL_DAILY_LIMIT` (dzienne budżety zapytań do AI)

DEPLOY:

- produkcja: Coolify z `docker-compose.coolify.yml` (backend, frontend na porcie 3000, TimescaleDB, Redis); push do `main` w Gitea uruchamia redeploy
- schemat bazy: `prisma db push` przy starcie kontenera
- lokalnie: `docker compose up` (bazy), `cd backend && npm run start:dev`, `cd frontend && npm run dev`; testy: `make test`

## Data we keep

Everything below is about members of the Discord servers the bot is on. A daily job (02:00) deletes what is past its limit.

| Data | Fields | Kept |
| --- | --- | --- |
| Member | Discord id, tag, username, avatar, status, custom status, current activities | While the member is on a server with the bot; removed by `/forget-me` |
| Change history (user, server, membership logs) | field, old value, new value, time | 14 days |
| Membership | user id, server id, join date, role names | While the member is on the server |
| Join/leave events | user id, server id, type, time | 90 days |
| Message records | message id, author id, channel id, time, has-attachment flag | 1 year by default (`/config retention`, 1 to 365 days) |
| Message text | content of the message | Off by default. Opt-in per server (`/config content`, `/setup`), deleted together with the message record after the retention period (1 year by default); text of servers that did not opt in is blanked by the daily job |
| Voice activity | user id, channel, mute/deafen/camera/stream flags, time | 7 days |
| AI conversation memory | question and answer text with the bot | 30 days (`/forget` deletes it) |
| Notes | notes the member or the AI saved | Until deleted (`/forget`, `/config forget-notes`) |
| Opt-outs | user id, server id | Until the server is removed |

Removing the bot from a server deletes all data of that server. Attachment URLs/names are no longer stored (the `messages.media` column is dropped). On start the container runs `backend/prisma/data-minimization.sql` before `prisma db push`: it drops `messages.media`, blanks all stored message text and resets every server to `storeContent=false`.

## Development

- bazy: `docker compose up`
- backend: `cd backend && npm run start:dev`
- frontend: `cd frontend && npm run dev`
- testy: `make test`
- lint: `make lint` (backend + frontend; errors block, only the untyped discord.js
  `no-unsafe-*` warnings remain)
- zależności: `make audit` (`npm audit --audit-level=high` w obu pakietach)
- test autoryzacji na prawdziwej bazie (per-guild): `npx prisma db push`, potem
  `DATABASE_URL=... npx ts-node test/authorization-integration.ts`

## Backups

- `DATABASE_URL=... BACKUP_DIR=/backups ./scripts/backup.sh` writes a gzipped `pg_dump`
  and prunes old dumps (`BACKUP_KEEP`, default 7). Schedule it from cron.
- Restore with `RESTORE_FORCE=1 DATABASE_URL=... ./scripts/restore.sh <dump.sql.gz>`.
  For TimescaleDB, wrap the restore in `timescaledb_pre_restore()` / `timescaledb_post_restore()`;
  the backend recreates hypertables, compression and the continuous aggregate on start.
- The `pg_dump` client must be the same major version as the server (PostgreSQL 17).
