/**
 * Strip CR/LF (and other control characters) from values that come from Discord or
 * the request before they are put into a log line, so an attacker-controlled guild
 * name or username cannot forge extra log entries (CWE-117).
 */
export function sanitizeLog(value: string | number | null | undefined): string {
  return (
    String(value ?? '')
      .replace(/[\r\n]+/g, ' ')
      // eslint-disable-next-line no-control-regex -- control characters are the point
      .replace(/[\u0000-\u001f\u007f]/g, '')
  );
}
