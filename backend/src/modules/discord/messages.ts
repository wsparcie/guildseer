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
  statsFooter: 'Guildseer • /top ranking • /summary podsumowanie AI',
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
    'Napisz pytanie po wzmiance, np. „@Guildseer kto był najaktywniejszy w tym tygodniu?”',
  othersNeedManage:
    'Podsumowanie innego członka wymaga uprawnienia Zarządzanie serwerem.',
  manageOnly: 'Zmiana ustawień wymaga uprawnienia Zarządzanie serwerem.',
  forgotten: (messages: number, notes: number) =>
    `🧹 Zapomniałem naszą rozmowę na tym serwerze (${messages} wiadomości) i ${notes} notatek o Tobie.`,
  configSaved: 'Zapisane.',
  notesCleared: (n: number) => `Usunięto ${n} notatek o serwerze.`,
  privacy:
    'Guildseer rejestruje na tym serwerze aktywność i zmiany, aby administratorzy widzieli statystyki i podsumowania:\n' +
    '• wiadomości: autor, kanał i czas; treść tylko jeśli administrator włączy (domyślnie wyłączone); wiadomości są usuwane po czasie retencji (domyślnie 1 rok)\n' +
    '• stany głosowe (kanał, wyciszenie, kamera, streaming), 7 dni\n' +
    '• zmiany profili i statusy, 14 dni\n' +
    '• pamięć rozmów z AI, 30 dni\n\n' +
    'Dane widzą tylko administratorzy tego serwera na dashboardzie. Nie sprzedajemy danych. Odbiorcy: Discord (źródło danych), Google Gemini (tylko funkcje AI, bez treści wiadomości) i Cloudflare (logi sieciowe z adresami IP).\n\n' +
    'Usunąć swoje dane: /forget-me. Gdy bot opuści serwer, wszystkie dane serwera są usuwane.\n' +
    'Polityka prywatności: https://guildseer.ksztabert.eu/privacy',
  forgetMeDone: (messages: number, voice: number, notes: number, ai: number) =>
    `🧹 Usunąłem Twoje dane na tym serwerze: ${messages} wiadomości, ${voice} stanów głosowych, ${notes} notatek, ${ai} wiadomości AI. Nie będę Cię już śledzić.`,
  joinNotice:
    'Cześć! Jestem Guildseer i rejestruję aktywność tego serwera dla administratorów (wiadomości, głos, statusy). Szczegóły i retencja: /privacy. Swoje dane usuniesz przez /forget-me.',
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
  statsFooter: 'Guildseer • /top leaderboard • /summary AI summary',
  topTitle: (guild, days) => `🏆 Most active on ${guild}: ${days} days`,
  pong: (ws, roundtrip, db, redis, uptime) =>
    `🏓 Pong!\nGateway: ${ws} ms · reply: ${roundtrip} ms · database: ${db} ms · Redis: ${redis} ms · up for ${uptime}`,
  aiOff: 'AI is off: GEMINI_API_KEY is not set.',
  aiDisabledHere: 'AI is turned off on this server (/config ai).',
  aiChannelOnly: (channels) => `I answer mentions only in: ${channels}.`,
  aiBusy: 'Too many questions at once: try again in a few minutes.',
  aiFailed: 'The AI is not answering. Try again in a moment.',
  mentionHint:
    'Put your question after the mention, e.g. "@Guildseer who was most active this week?"',
  othersNeedManage:
    'Summarising another member needs the Manage Server permission.',
  manageOnly: 'Changing settings needs the Manage Server permission.',
  forgotten: (messages, notes) =>
    `🧹 I forgot our conversation on this server (${messages} messages) and ${notes} notes about you.`,
  configSaved: 'Saved.',
  notesCleared: (n) => `Deleted ${n} server notes.`,
  privacy:
    'Guildseer records activity and changes on this server so admins can see statistics and summaries:\n' +
    '• messages: author, channel and time; text only if an admin turns it on (off by default); messages are deleted after the retention period (default 1 year)\n' +
    '• voice states (channel, mute, camera, streaming), 7 days\n' +
    '• profile changes and statuses, 14 days\n' +
    '• AI conversation memory, 30 days\n\n' +
    'Only admins of this server see the data on the dashboard. We do not sell data. Recipients: Discord (the source), Google Gemini (AI features only, never message text) and Cloudflare (network logs with IP addresses).\n\n' +
    'Delete your data: /forget-me. If the bot leaves the server, all server data is removed.\n' +
    'Privacy policy: https://guildseer.ksztabert.eu/privacy',
  forgetMeDone: (messages, voice, notes, ai) =>
    `🧹 I deleted your data on this server: ${messages} messages, ${voice} voice states, ${notes} notes, ${ai} AI messages. I will no longer track you.`,
  joinNotice:
    "Hi! I'm Guildseer and I record this server's activity for admins (messages, voice, statuses). Details and retention: /privacy. Delete your data with /forget-me.",
};

export function t(lang: string): Messages {
  return lang === 'en' ? en : pl;
}

export function uptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`;
}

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
