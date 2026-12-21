// The game moved from tower-monster.vercel.app to tower.meebits.studio. Browsers keep each address's
// storage apart, so the old address packs this device's accounts and settings into the link it
// redirects to; the new address merges them in. The packed data sits after "#", which browsers
// never send to any server.

export const NEW_HOME = "https://tower.meebits.studio";
const OLD_HOSTS = ["tower-monster.vercel.app"];
const PREFIX = "tower-monster-";
const ACCOUNTS = "tower-monster-accounts";
const LAST = "tower-monster-last-account";
const saveKey = (id: string) => `tower-monster-save-v1:${id}`;

interface Acc {
  id: string;
  name: string;
  created: number;
  token?: string;
}

const enc = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const dec = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

/** On the old address: go to the new one, taking this device's accounts along. Returns true if leaving. */
export function moveIfOldAddress(): boolean {
  if (!OLD_HOSTS.includes(location.hostname)) return false;
  const data: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith(PREFIX)) data[k] = localStorage.getItem(k)!;
    }
  } catch {
    /* storage blocked: move without it */
  }
  const hash = Object.keys(data).length ? `#move=${enc(JSON.stringify({ v: 1, data }))}` : "";
  location.replace(`${NEW_HOME}/${location.search}${hash}`);
  return true;
}

/** On the new address: merge in what the old address sent, keeping the newest game of each account. */
export function takeMovedData(): void {
  const m = location.hash.match(/^#move=([A-Za-z0-9_-]+)$/);
  if (!m) return;
  history.replaceState(null, "", location.pathname + location.search); // never leave it in the address bar
  let data: Record<string, string>;
  try {
    data = (JSON.parse(dec(m[1])) as { data: Record<string, string> }).data ?? {};
  } catch {
    return;
  }
  const get = (k: string) => localStorage.getItem(k);
  const set = (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* full: skip */
    }
  };
  const parse = <T>(v: string | null | undefined): T | null => {
    try {
      return v ? (JSON.parse(v) as T) : null;
    } catch {
      return null;
    }
  };

  // Accounts: same token = same account (keep the newer game); otherwise add it.
  const mine = parse<Acc[]>(get(ACCOUNTS)) ?? [];
  const theirs = parse<Acc[]>(data[ACCOUNTS]) ?? [];
  for (const acc of theirs) {
    const old = { save: data[saveKey(acc.id)], t: Number(parse<number>(data[`${saveKey(acc.id)}:t`]) ?? 0) };
    const same = acc.token ? mine.find((a) => a.token === acc.token) : undefined;
    if (same) {
      const t = Number(parse<number>(get(`${saveKey(same.id)}:t`)) ?? 0);
      if (old.save && old.t > t) {
        set(saveKey(same.id), old.save);
        set(`${saveKey(same.id)}:t`, JSON.stringify(old.t));
      }
      continue;
    }
    let id = acc.id;
    while (mine.some((a) => a.id === id)) id = Math.random().toString(36).slice(2, 10);
    let name = acc.name;
    for (let n = 2; mine.some((a) => a.name.toLowerCase() === name.toLowerCase()); n++) name = `${acc.name} ${n}`;
    mine.push({ ...acc, id, name });
    if (old.save) set(saveKey(id), old.save);
    if (old.t) set(`${saveKey(id)}:t`, JSON.stringify(old.t));
    if (data[LAST] && parse<string>(data[LAST]) === acc.id && !get(LAST)) set(LAST, JSON.stringify(id));
  }
  set(ACCOUNTS, JSON.stringify(mine));

  // Settings (language, view, sound...): only where this address has none yet.
  for (const [k, v] of Object.entries(data)) {
    if (k === ACCOUNTS || k === LAST || k.startsWith("tower-monster-save")) continue;
    if (get(k) === null) set(k, v);
  }
}
