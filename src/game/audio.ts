// Sound effects, made on the fly with Web Audio (no files to download), and the background music.
// Browsers only allow sound after the player has touched or clicked the page, so `unlock()` is
// called from the first gesture.

const SFX_KEY = "tower-monster-sfx";
const MUSIC_KEY = "tower-monster-music";

export type Sfx =
  | "swing" | "hit" | "bow" | "cast" | "jump" | "jump2" | "land" | "step" | "hurt" | "coin"
  | "kill" | "portal" | "door" | "buy" | "levelup" | "death" | "chat" | "click" | "boom" | "vortex" | "rocket" | "saucer" | "beam" | "whistle";

/**
 * Background music: WarpSound's album "Meebits Turn On", the same tracks as meebit-world. The files
 * are on IPFS; cdn.warpsound.ai no longer serves them, so they come from public IPFS gateways, the next
 * gateway being tried when one fails.
 */
const ALBUM = "QmaATLFQu9sjeuMVuP1zj7Kkv9CZDNF3YGAE739oqPq4No";
const GATEWAYS = ["https://ipfs.io/ipfs/", "https://dweb.link/ipfs/", "https://gateway.pinata.cloud/ipfs/"];
const ALBUM_TRACKS = [
  "DJ Dragoon - Fyoog Fire",
  "Gnar Heart - Rendered Asteroid",
  "Glitch - Museum Night",
  "Nayomi - Bits In My Eye",
  "DJ Dragoon - Trashkitball",
];
let tracks: string[] = ALBUM_TRACKS;
const trackUrl = (name: string, gateway: number) => `${GATEWAYS[gateway]}${ALBUM}/MP3/${encodeURIComponent(name)}.mp3`;

class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private music: HTMLAudioElement | null = null;
  private track = 0;
  private unlocked = false;
  private failures = 0;
  sfxOn = localStorage.getItem(SFX_KEY) !== "0";
  musicOn = localStorage.getItem(MUSIC_KEY) !== "0";

  /** The first touch, click or key press: sound is allowed from now on. */
  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      const n = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = n;
      void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
    if (this.musicOn) this.startMusic();
  }

  setSfx(on: boolean): void {
    this.sfxOn = on;
    localStorage.setItem(SFX_KEY, on ? "1" : "0");
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    localStorage.setItem(MUSIC_KEY, on ? "1" : "0");
    if (on) this.startMusic();
    else this.music?.pause();
  }

  private gateway = 0;

  private startMusic(): void {
    if (!this.unlocked || !tracks.length) return;
    if (!this.music) {
      this.music = new window.Audio();
      this.music.volume = 0.35;
      this.music.preload = "auto";
      this.music.onended = () => {
        this.failures = 0;
        this.nextTrack();
      };
      this.music.onplaying = () => (this.failures = 0);
      // Won't load: the same track from the next gateway; after every gateway, the next track.
      // Give up once nothing at all works.
      this.music.onerror = () => {
        if (++this.failures > tracks.length * GATEWAYS.length) return;
        this.gateway = (this.gateway + 1) % GATEWAYS.length;
        if (this.gateway === 0) this.track = (this.track + 1) % tracks.length;
        setTimeout(() => this.load(), 800);
      };
      this.track = Math.floor(Math.random() * tracks.length);
      this.load();
      return;
    }
    void this.music.play().catch(() => {});
  }

  private load(): void {
    if (!this.music) return;
    this.music.src = trackUrl(tracks[this.track], this.gateway);
    if (this.musicOn) void this.music.play().catch(() => {});
  }

  private nextTrack(): void {
    if (!this.music || !tracks.length) return;
    this.track = (this.track + 1) % tracks.length;
    this.load();
  }

  /** The tab is hidden: pause the music, and pick it up again when it comes back. */
  pauseForHidden(hidden: boolean): void {
    if (!this.music) return;
    if (hidden) this.music.pause();
    else if (this.musicOn) void this.music.play().catch(() => {});
  }

  play(name: Sfx, volume = 1): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxOn || !this.master) return;
    const t = ctx.currentTime;
    const v = volume;
    switch (name) {
      case "swing": this.whoosh(t, 0.18, 1800, 500, 0.5 * v); break;
      case "hit": this.tone(t, "square", 180, 60, 0.12, 0.35 * v); this.burst(t, 0.07, 2500, 0.4 * v); break;
      case "bow": this.tone(t, "triangle", 520, 220, 0.15, 0.35 * v); this.whoosh(t + 0.03, 0.15, 3000, 1500, 0.25 * v); break;
      case "cast": this.tone(t, "sine", 400, 1200, 0.3, 0.25 * v); this.tone(t + 0.05, "triangle", 600, 1800, 0.25, 0.15 * v); break;
      case "jump": this.tone(t, "square", 260, 620, 0.14, 0.15 * v); break;
      case "jump2": this.tone(t, "square", 420, 980, 0.16, 0.15 * v); this.whoosh(t, 0.25, 1200, 400, 0.2 * v); break;
      case "land": this.burst(t, 0.09, 400, 0.45 * v); break;
      case "step": this.burst(t, 0.04, 700 + Math.random() * 300, 0.12 * v); break;
      case "hurt": this.tone(t, "sawtooth", 300, 90, 0.22, 0.3 * v); break;
      case "coin": this.tone(t, "square", 988, 988, 0.07, 0.15 * v); this.tone(t + 0.07, "square", 1319, 1319, 0.16, 0.15 * v); break;
      case "kill": this.tone(t, "square", 500, 120, 0.25, 0.25 * v); this.burst(t, 0.2, 1200, 0.3 * v); break;
      case "portal": this.tone(t, "sine", 300, 900, 0.5, 0.25 * v); this.tone(t + 0.1, "sine", 450, 1350, 0.45, 0.15 * v); break;
      case "door": this.burst(t, 0.15, 300, 0.4 * v); this.tone(t, "triangle", 140, 100, 0.2, 0.2 * v); break;
      case "buy": [784, 988, 1175].forEach((f, i) => this.tone(t + i * 0.07, "square", f, f, 0.1, 0.13 * v)); break;
      case "levelup": [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(t + i * 0.11, "square", f, f, i === 5 ? 0.4 : 0.11, 0.15 * v)); break;
      case "death": [392, 330, 262, 196].forEach((f, i) => this.tone(t + i * 0.18, "triangle", f, f * 0.97, 0.2, 0.25 * v)); break;
      case "chat": this.tone(t, "sine", 880, 880, 0.06, 0.15 * v); this.tone(t + 0.07, "sine", 1175, 1175, 0.1, 0.15 * v); break;
      // Seven seconds of rising wind and shimmer, for the trip through space.
      case "vortex":
        for (let i = 0; i < 9; i++) this.burst(t + i * 0.75, 1.5, 300 + i * 170, 0.22 * v);
        this.tone(t, "sine", 70, 260, 6.5, 0.22 * v);
        this.tone(t + 0.3, "triangle", 140, 700, 5.6, 0.07 * v);
        [523, 659, 784, 988, 1175, 1319, 1568, 1976].forEach((f, i) => this.tone(t + 5 + i * 0.28, "sine", f, f, 0.7, 0.07 * v));
        break;
      case "rocket":
        for (let i = 0; i < 16; i++) this.burst(t + i * 0.27, 0.8, 520 - i * 18, (0.42 - i * 0.016) * v);
        this.tone(t, "sawtooth", 46, 90, 4.2, 0.07 * v);
        break;
      case "saucer":
        for (let i = 0; i < 14; i++) this.tone(t + i * 0.2, "sine", i % 2 ? 620 : 440, i % 2 ? 440 : 620, 0.21, (0.13 - i * 0.006) * v);
        this.tone(t, "triangle", 90, 180, 2.8, 0.14 * v);
        break;
      case "beam": [330, 440, 587, 784, 1046].forEach((f, i) => this.tone(t + i * 0.13, "sine", f, f * 1.5, 0.5, 0.11 * v)); break;
      case "whistle": // two notes, the second one trembling
        this.tone(t, "sine", 1500, 2300, 0.16, 0.22 * v);
        for (let i = 0; i < 6; i++) this.tone(t + 0.2 + i * 0.07, "sine", i % 2 ? 2500 : 2150, i % 2 ? 2150 : 2500, 0.075, 0.22 * v);
        break;
      case "boom": this.burst(t, 0.35, 260, 0.7 * v); this.tone(t, "sine", 110, 38, 0.4, 0.5 * v); break;
      case "click": this.tone(t, "square", 700, 700, 0.03, 0.08 * v); break;
    }
  }

  private tone(t: number, type: OscillatorType, from: number, to: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /** A short noise burst through a low-pass filter: thuds, footsteps, impacts. */
  private burst(t: number, dur: number, cutoff: number, vol: number): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noise;
    f.type = "lowpass";
    f.frequency.value = cutoff;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master!);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  /** Noise swept through a band-pass filter: a blade or an arrow through the air. */
  private whoosh(t: number, dur: number, from: number, to: number, vol: number): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noise;
    f.type = "bandpass";
    f.Q.value = 2;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master!);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }
}

export const audio = new Audio();

export function setMusicTracks(urls: string[]): void {
  tracks = urls;
}
