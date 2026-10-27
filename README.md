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

backend: Node.js + Nest.js with Fastify + Necord.js

database: PostgreSQL with TimeScaleDB+ Prisma with Redis

frontend: React + Next.js

devops: Docker + Kubernetes

profiling: Prometheus + Grafana

AI: Deepseek

STYLE:

https://nostalgic-css.github.io/NES.css/

https://github.com/nostalgic-css/NES.css

https://github.com/matt-auckland/retro-css

https://github.com/N-Ziermann/NesPaletteEditor

DESCRIPTION:

Bot do discorda mający na celu monitorowanie i analizowanie aktywności i zmian na serwerach oraz zachowań i interakcji użytkowników. Sprawdzałby atrybuty każdego użytkownika i serwera pod kątem zmian i rejestrowałby je w bazie. Zarejestrowane dane byłyby dostępne za pośrednictwem panelu webowego oraz za pomoca komend tworzących widgety z logami, statystykami, wykresami i podsumowaniami dla użytkowników oraz serwerów. Ewentualnie oferowałby funkcje tj prognoza pogody, wiadomości na żywo, ceny akcji oraz walut na żywo, kalendarz z przypomnieniami, szachy i warcaby, odtwarzacz muzyki, odtwarzacz wideo, widżety ze statystykami itp itd. Można by rozszerzyć o analizę zachowań oraz śledzenie rutyny z pomocą SI.

DATABASE:

Instances:

- instance with all saved log values
- instance with only latest values for changes detecting
- instance with live values regidstered every 10 seconds

Models:

- USERS
- GUILDS
- USERGUILDS(TEXTCHANNELS, VOICECHANNELS)

USER {

- id: value
- created: date
- tag: tag
- name: username+timestamp
- avatar: avatarname+link+timestamp
- status: (online/afk/dnd/offline)+timestamp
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

DASHBOARD:

zakres globalny: użytkownicy, gildie

zakres użytkowników: gildie użytkownika, zmiany na żywo

zakres gildii: statystyki gildii, statystyki kanałów tekstowych, statystyki kanałów głosowych, zmiany na żywo + podsumowanie AI

zakres gildii użytkownika i użytkowników gildii: statystyki gildii użytkownika + podsumowanie AI

FEATURES:

- integracja z Deepseek ai z pamięcią dla każdego użytkownika korzystającego z interakcji
- opisowe podsumowanie harmonogramów, działań i zachowań gildii i użytkowników z wykorzystaniem sztucznej inteligencji
- sztuczna inteligencja z dostępem do bazy danych i interfejsu API Discord
- pomoc
- ping
- lokalna prognoza pogody
- ważne wiadomości na żywo
- ceny akcji na żywo wraz z wiadomościami
- kalendarz świąt z przypomnieniami o ważnych wydarzeniach
- szachy i warcaby
- odtwarzacz muzyki
- odtwarzacz wideo
- widget ze statystykami
- dostosowane zachowanie dla każdej gildii na podstawie poprzednich interakcji
