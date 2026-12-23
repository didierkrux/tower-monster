/** "5 minutes ago", "yesterday"…, in the player's language. Times are in seconds. */
export function ago(at: number, lang: string, now = Date.now() / 1000): string {
  const s = Math.max(0, now - at), f = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  // Rounded down, so that it never says "60 minutes" or "24 hours".
  if (s < 3600) return f.format(-Math.max(1, Math.floor(s / 60)), "minute");
  if (s < 86400) return f.format(-Math.floor(s / 3600), "hour");
  if (s < 86400 * 30) return f.format(-Math.floor(s / 86400), "day");
  if (s < 86400 * 365) return f.format(-Math.min(11, Math.floor(s / 86400 / 30)), "month");
  return f.format(-Math.floor(s / 86400 / 365), "year");
}
