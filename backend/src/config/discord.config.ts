import { registerAs } from '@nestjs/config';

export default registerAs('discord', () => ({
  token: process.env.DISCORD_TOKEN,
  clientId: process.env.DISCORD_CLIENT_ID,
  clientSecret: process.env.DISCORD_CLIENT_SECRET,
}));

/**
 * Guilds that get the slash commands instantly, from a comma-separated list. Necord
 * registers only to these guilds when given an array, so an empty variable has to
 * become `false` (global registration) instead of `['']`.
 */
export function developmentGuilds(value?: string): string[] | false {
  const ids = (value ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  return ids.length ? ids : false;
}
