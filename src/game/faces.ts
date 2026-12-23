// Everyone's avatar: the face of the Meebit they play as. Drawn once per Meebit (thumbs.ts), kept on this device
// so that the home screen and the lists show it at once, and put in the page as <img data-face> by faceImg().
import { iconUrl } from "./icons";

const KEY = "tower-monster-face4:", INDEX = "tower-monster-faces4", KEEP = 24;
// The first faces were off-centre: forget them.
try {
  for (const v of ["", "2", "3"]) {
    for (const old of JSON.parse(localStorage.getItem(`tower-monster-faces${v}`) ?? "[]") as number[]) localStorage.removeItem(`tower-monster-face${v}:${old}`);
    localStorage.removeItem(`tower-monster-faces${v}`);
  }
} catch { /* storage off */ }
const ready = new Map<number, string>(), pending = new Map<number, Promise<string>>();
let make: ((token: number) => Promise<string>) | null = null;

/** Who draws the faces (the game's offscreen renderer). */
export function setFaceMaker(f: (token: number) => Promise<string>): void {
  make = f;
}

const ok = (token: number): boolean => Number.isInteger(token) && token >= 1 && token <= 20000;

/** The face if this device already has it. */
export function cachedFace(token: number): string | null {
  if (!ok(token)) return null;
  let url = ready.get(token) ?? null;
  if (!url) {
    try {
      url = localStorage.getItem(KEY + token);
    } catch { /* storage off */ }
    if (url && !url.startsWith("data:image/")) url = null;
    if (url) ready.set(token, url);
  }
  return url;
}

function keep(token: number, url: string): void {
  ready.set(token, url);
  try {
    const list = (JSON.parse(localStorage.getItem(INDEX) ?? "[]") as number[]).filter((x) => x !== token);
    list.unshift(token);
    for (const old of list.splice(KEEP)) localStorage.removeItem(KEY + old);
    localStorage.setItem(KEY + token, url);
    localStorage.setItem(INDEX, JSON.stringify(list));
  } catch { /* storage off or full: this visit only */ }
}

/** A Meebit's face (drawn the first time). */
export function meebitFace(token: number): Promise<string> {
  const have = cachedFace(token);
  if (have) return Promise.resolve(have);
  if (!ok(token) || !make) return Promise.reject(new Error("no face"));
  let p = pending.get(token);
  if (!p) {
    p = make(token).then((url) => (keep(token, url), url));
    void p.catch(() => undefined).then(() => pending.delete(token));
    pending.set(token, p);
  }
  return p;
}

/** An avatar for the page: the face at once if known, a plain figure until fillFaces() has drawn it (or for nobody: 0). */
export function faceImg(token: number | undefined, cls = "ic"): string {
  const n = ok(token ?? 0) ? token! : 0, have = n ? cachedFace(n) : null;
  return `<img class="${cls} face${have ? " ready" : ""}" alt="" src="${have ?? iconUrl("person")}"${n && !have ? ` data-face="${n}"` : ""} />`;
}

/** Draw the faces still missing under `root`. */
export function fillFaces(root: ParentNode = document): void {
  root.querySelectorAll<HTMLImageElement>("img[data-face]").forEach((img) => {
    const token = Number(img.dataset.face);
    img.removeAttribute("data-face");
    void meebitFace(token).then((url) => {
      img.src = url;
      img.classList.add("ready");
    }, () => undefined);
  });
}
