/* The bot's own texts in the server's language (/config language). */

const pl = {
  serverOnly: 'Użyj tej komendy na serwerze.',
  none: 'brak danych',
  members: 'Członkowie',
  activeMembers: 'Aktywni',
  messages: 'Wiadomości',
  perDay: 'Wiadomości dziennie',
  byHour: 'Pora dnia (wiadomości wg godziny)',
  textChannels: 'Kanały tekstowe',
  voiceChannels: (joins: number, members: number) =>
    `Kanały głosowe: ${joins} wejść, ${members} osób`,
  statsTitle: (guild: string, days: number) =>
    `📊 ${guild}: ostatnie ${days} dni`,
  statsFooter: 'Sogga • /top ranking • /summary podsumowanie AI',
  topTitle: (guild: string, days: number) =>
    `🏆 Najaktywniejsi na ${guild}: ${days} dni`,
  pong: (
    ws: number,
    roundtrip: number,
    db: number,
    redis: number,
    uptime: string,
  ) =>
    `🏓 Pong!\nGateway: ${ws} ms · odpowiedź: ${roundtrip} ms · baza: ${db} ms · Redis: ${redis} ms · działa od ${uptime}`,
  aiOff: 'AI jest wyłączone: brakuje klucza GEMINI_API_KEY.',
  aiDisabledHere: 'AI jest wyłączone na tym serwerze (/config ai).',
  aiChannelOnly: (channels: string) =>
    `Odpowiadam na wzmianki tylko na: ${channels}.`,
  aiBusy: 'Za dużo pytań naraz: spróbuj za kilka minut.',
  aiFailed: 'AI nie odpowiada. Spróbuj ponownie za chwilę.',
  mentionHint:
    'Napisz pytanie po wzmiance, np. „@Sogga kto był najaktywniejszy w tym tygodniu?”',
  othersNeedManage:
    'Podsumowanie innego członka wymaga uprawnienia Zarządzanie serwerem.',
  forgotten: (messages: number, notes: number) =>
    `🧹 Zapomniałem naszą rozmowę na tym serwerze (${messages} wiadomości) i ${notes} notatek o Tobie.`,
  configSaved: 'Zapisane.',
  notesCleared: (n: number) => `Usunięto ${n} notatek o serwerze.`,
  privacy:
    'Sogga rejestruje na tym serwerze aktywność i zmiany, aby administratorzy widzieli statystyki i podsumowania:\n' +
    '• wiadomości (treść i załączniki) — 30 dni\n' +
    '• stany głosowe (kanał, wyciszenie, kamera, streaming) — 7 dni\n' +
    '• zmiany profili i statusy — 14 dni\n' +
    '• pamięć rozmów z AI — 30 dni\n\n' +
    'Dane widzą tylko administratorzy tego serwera na dashboardzie. Nie sprzedajemy danych i nie udostępniamy ich poza serwer.\n\n' +
    'Usunąć swoje dane: /forget-me. Gdy bot opuści serwer, wszystkie dane serwera są usuwane.\n' +
    'Polityka prywatności: https://sogga.wsparcie.dev/privacy',
  forgetMeDone: (messages: number, voice: number, notes: number, ai: number) =>
    `🧹 Usunąłem Twoje dane na tym serwerze: ${messages} wiadomości, ${voice} stanów głosowych, ${notes} notatek, ${ai} wiadomości AI. Nie będę Cię już śledzić.`,
  joinNotice:
    'Cześć! Jestem Sogga i rejestruję aktywność tego serwera dla administratorów (wiadomości, głos, statusy). Szczegóły i retencja: /privacy. Swoje dane usuniesz przez /forget-me.',
};

type Messages = typeof pl;

const en: Messages = {
  serverOnly: 'Use this command on a server.',
  none: 'no data',
  members: 'Members',
  activeMembers: 'Active',
  messages: 'Messages',
  perDay: 'Messages per day',
  byHour: 'Time of day (messages by hour)',
  textChannels: 'Text channels',
  voiceChannels: (joins, members) =>
    `Voice channels: ${joins} joins, ${members} people`,
  statsTitle: (guild, days) => `📊 ${guild}: last ${days} days`,
  statsFooter: 'Sogga • /top leaderboard • /summary AI summary',
  topTitle: (guild, days) => `🏆 Most active on ${guild}: ${days} days`,
  pong: (ws, roundtrip, db, redis, uptime) =>
    `🏓 Pong!\nGateway: ${ws} ms · reply: ${roundtrip} ms · database: ${db} ms · Redis: ${redis} ms · up for ${uptime}`,
  aiOff: 'AI is off: GEMINI_API_KEY is not set.',
  aiDisabledHere: 'AI is turned off on this server (/config ai).',
  aiChannelOnly: (channels) => `I answer mentions only in: ${channels}.`,
  aiBusy: 'Too many questions at once: try again in a few minutes.',
  aiFailed: 'The AI is not answering. Try again in a moment.',
  mentionHint:
    'Put your question after the mention, e.g. "@Sogga who was most active this week?"',
  othersNeedManage:
    'Summarising another member needs the Manage Server permission.',
  forgotten: (messages, notes) =>
    `🧹 I forgot our conversation on this server (${messages} messages) and ${notes} notes about you.`,
  configSaved: 'Saved.',
  notesCleared: (n) => `Deleted ${n} server notes.`,
  privacy:
    'Sogga records activity and changes on this server so admins can see statistics and summaries:\n' +
    '• messages (text and attachments) — 30 days\n' +
    '• voice states (channel, mute, camera, streaming) — 7 days\n' +
    '• profile changes and statuses — 14 days\n' +
    '• AI conversation memory — 30 days\n\n' +
    'Only admins of this server see the data on the dashboard. We do not sell or share it outside the server.\n\n' +
    'Delete your data: /forget-me. If the bot leaves the server, all server data is removed.\n' +
    'Privacy policy: https://sogga.wsparcie.dev/privacy',
  forgetMeDone: (messages, voice, notes, ai) =>
    `🧹 I deleted your data on this server: ${messages} messages, ${voice} voice states, ${notes} notes, ${ai} AI messages. I will no longer track you.`,
  joinNotice:
    "Hi! I'm Sogga and I record this server's activity for admins (messages, voice, statuses). Details and retention: /privacy. Delete your data with /forget-me.",
};

/** `lang` is a GuildProfile.language value; anything but "en" gets Polish. */
export function t(lang: string): Messages {
  return lang === 'en' ? en : pl;
}

/** "3 d 4 h" from seconds */
export function uptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`;
}

/** Discord messages stop at 2000 characters: split on paragraph or line breaks. */
export function splitMessage(text: string, limit = 1900): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (rest.length > limit) {
    const cut = Math.max(
      rest.lastIndexOf('\n\n', limit),
      rest.lastIndexOf('\n', limit),
      rest.lastIndexOf(' ', limit),
    );
    const at = cut > limit / 2 ? cut : limit;
    parts.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}
