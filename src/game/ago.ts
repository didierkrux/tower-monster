/** "5 minutes ago", "yesterday"…, in the player's language. Times are in seconds. */
export function ago(at: number, lang: string, now = Date.now() / 1000): string {
  const s = Math.max(0, now - at), f = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  if (s < 3600) return f.format(-Math.max(1, Math.round(s / 60)), "minute");
  if (s < 86400) return f.format(-Math.round(s / 3600), "hour");
  if (s < 86400 * 30) return f.format(-Math.round(s / 86400), "day");
  return f.format(-Math.round(s / 86400 / 30), "month");
}
