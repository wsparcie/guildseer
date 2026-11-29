DO $$
BEGIN
  IF to_regclass('public.messages') IS NOT NULL THEN
    ALTER TABLE messages DROP COLUMN IF EXISTS media;
    UPDATE messages SET content = '' WHERE content <> '';
  END IF;
  IF to_regclass('public.guild_profiles') IS NOT NULL THEN
    UPDATE guild_profiles SET "storeContent" = false, "retentionDays" = LEAST("retentionDays", 7);
  END IF;
END
$$;
