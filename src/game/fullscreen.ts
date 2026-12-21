// Full screen on every device we can. iPhones can't put a web page in full screen (Safari only
// allows it for videos); there the answer is to add the game to the home screen, where it opens
// full screen like an app (see public/manifest.webmanifest and the apple-* tags in index.html).

type El = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type Doc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
};

const el = document.documentElement as El;
const doc = document as Doc;

/** Opened from the home screen (installed web app): already full screen. */
export function isInstalled(): boolean {
  return matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** iPhone, iPod, and iPads that say they are Macs. */
export function isIOS(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/** Can this browser put the page in full screen? (iPad Safari: yes, with the webkit name; iPhone: no.) */
export function canFullscreen(): boolean {
  return !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled) && !!(el.requestFullscreen || el.webkitRequestFullscreen);
}

export function isFullscreen(): boolean {
  return !!(doc.fullscreenElement || doc.webkitFullscreenElement);
}

/** Enter or leave full screen. Returns false if this browser can't do it. */
export async function toggleFullscreen(): Promise<boolean> {
  if (!canFullscreen()) return false;
  try {
    if (isFullscreen()) {
      await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.());
      return true;
    }
    await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: "hide" }) : el.webkitRequestFullscreen?.());
    // Phones: turn sideways where the browser lets us (Android).
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.("landscape")?.catch?.(() => {});
    return true;
  } catch {
    return false;
  }
}
