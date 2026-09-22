// THE MUSIC: the player's own tracks, found by the build, played in order
// on a loop with a crossfade between them, through the graph like everything
// else (its own bus, ducked under a breach, a blast and a life; quieter on
// the road than between boards — `mix.music`).
//
// ONE GLOB, the portraits' pattern (`ui/art.ts`): `src/audio/music/
// track-N.mp3`, sorted by N. Vite hashes each file into `/assets/` and hands
// this module the URLs; nothing else knows where the files are, and a new
// track is a new file. Eager, but `?url` — the strings are resolved at
// build and a file is fetched only when it is about to play.
//
// TWO DECKS, STREAMED. A track is an `<audio>` element behind a
// MediaElementAudioSourceNode — never `decodeAudioData`, which would hold a
// five-minute track as fifty megabytes of floats on a phone. Two elements
// alternate: as one nears its end the other starts on the next track and
// the two cross over `mix.music.fade`. A deck's gain is only the crossfade
// (0..1); the level is the bus's.
//
// THE BLESSING. A media element may only start inside a gesture, and on iOS
// that is per ELEMENT: one that has been played once by a tap may be played
// again by a timer. So the engine's unlock (`audio.ts`, the first gesture)
// plays both decks on a generated instant of silence and pauses them, and
// from then on the crossfade is free to start whatever it likes.

import { CONFIG } from '../config.ts';

const M = CONFIG.audio.mix.music;

const FILES = import.meta.glob('./music/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** every track in the folder, in the order of the number in its name */
export const TRACKS: { name: string; url: string }[] = Object.entries(FILES)
  .map(([path, url]) => ({ name: path.replace(/^.*\//, '').replace(/\.mp3$/, ''), url }))
  .sort((a, b) => (numberOf(a.name) - numberOf(b.name)) || a.name.localeCompare(b.name));

function numberOf(name: string): number {
  const m = /(\d+)/.exec(name);
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
}

/** a WAV of one silent frame, generated — the blessing needs a source and
 *  nothing binary ships for it */
const SILENCE = ((): string => {
  const b = new ArrayBuffer(48);
  const v = new DataView(b);
  const str = (o: number, s: string): void => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 40, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true);
  v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, 4, true);
  let s = '';
  for (const c of new Uint8Array(b)) s += String.fromCharCode(c);
  return `data:audio/wav;base64,${btoa(s)}`;
})();

export interface MusicPlayer {
  /** inside a gesture: let the decks play later without one */
  bless(): void;
  /** each frame: whether music is wanted at all, and the time */
  update(wanted: boolean, t: number): void;
  /** on to the next track, crossfading now */
  skip(): void;
  /** the track playing, by name, or null */
  now(): string | null;
  /** a deck is actually running (not paused by the page going away) */
  playing(): boolean;
  /** the page went away, or came back */
  suspend(on: boolean): void;
}

interface Deck {
  el: HTMLAudioElement;
  gain: GainNode;
  /** index into TRACKS, or −1 */
  track: number;
  blessed: boolean;
  /** bumped on every start, so a fade-out's pause cannot land on a later track */
  gen: number;
}

export function createMusic(ctx: AudioContext, out: AudioNode): MusicPlayer {
  const decks: Deck[] = [0, 1].map(() => {
    const el = document.createElement('audio');
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    const gain = ctx.createGain();
    gain.gain.value = 0;
    ctx.createMediaElementSource(el).connect(gain).connect(out);
    return { el, gain, track: -1, blessed: false, gen: 0 };
  });
  let current = -1;
  /** the next track to start */
  let next = 0;
  /** A CROSSFADE IS A SPAN OF TIME, not a wait for `ended`: an MP3's
   *  duration is an estimate, and the fade-out pauses the old deck a hair
   *  before its true end, so `ended` may never fire — the first cut waited
   *  on it and stalled after one crossover (measured, 2026-09-21). */
  let crossUntil = -1;
  let suspended = false;
  let playing = false;

  for (const d of decks) {
    d.el.addEventListener('ended', () => {
      // the deck on air finished with no crossfade in flight (a track
      // shorter than the fade): the next update starts the next track
      if (decks[current] === d && ctx.currentTime >= crossUntil) { d.track = -1; playing = false; }
    });
    d.el.addEventListener('error', () => {
      // a file that will not play is skipped, and said once under dev
      if (import.meta.env.DEV && d.track >= 0) console.error(`music: ${TRACKS[d.track]?.name} would not play`);
      if (decks[current] === d) { d.track = -1; playing = false; crossUntil = -1; }
    });
  }

  function start(deckIndex: number, trackIndex: number, t: number, fadeIn: number): void {
    const d = decks[deckIndex];
    const track = TRACKS[trackIndex];
    if (!track) return;
    d.track = trackIndex;
    d.gen++;
    // primed already (below) or not: a src set to itself reloads the file
    if (!d.el.src.endsWith(track.url)) d.el.src = track.url;
    d.el.currentTime = 0;
    d.gain.gain.cancelScheduledValues(t);
    d.gain.gain.setValueAtTime(0, t);
    d.gain.gain.linearRampToValueAtTime(1, t + fadeIn);
    void d.el.play().catch(() => { /* not blessed yet: the next update tries again */ });
    next = (trackIndex + 1) % TRACKS.length;
    // PRIME the other deck with what comes next, so the crossfade starts on
    // a buffered file rather than a fetch — a phone on the road has no time
    const other = decks[1 - deckIndex];
    const coming = TRACKS[next];
    if (coming && other.track < 0 && !other.el.src.endsWith(coming.url)) { other.el.src = coming.url; other.el.load(); }
  }

  function fadeOut(d: Deck, t: number, seconds: number): void {
    d.gain.gain.cancelScheduledValues(t);
    d.gain.gain.setTargetAtTime(0, t, Math.max(0.01, seconds / 4));
    // −35 dB by then; paused unless the deck was started again meanwhile
    const gen = d.gen;
    window.setTimeout(() => { if (d.gen === gen) { d.el.pause(); d.track = -1; } }, seconds * 1000 + 150);
  }

  return {
    bless() {
      for (const d of decks) {
        if (d.blessed) continue;
        d.blessed = true;
        d.el.src = SILENCE;
        void d.el.play().then(() => d.el.pause()).catch(() => { d.blessed = false; });
      }
    },
    update(wanted, t) {
      if (TRACKS.length === 0 || suspended) return;
      if (!wanted) {
        if (playing) { for (const d of decks) fadeOut(d, t, 0.6); playing = false; crossUntil = -1; }
        return;
      }
      if (!playing) {
        current = current < 0 ? 0 : current;
        start(current, next, t, 1.5);
        playing = true;
        return;
      }
      const d = decks[current];
      const el = d.el;
      // the crossfade: as the track nears its end the other deck comes in
      if (t >= crossUntil && Number.isFinite(el.duration) && el.duration > 0 && el.duration - el.currentTime < M.fade) {
        crossUntil = t + M.fade + 0.3;
        const other = 1 - current;
        start(other, next, t, M.fade);
        fadeOut(d, t, M.fade);
        current = other;
      }
      // a deck told to play before it was blessed: ask again
      if (el.paused && el.readyState >= 2 && d.track >= 0 && t >= crossUntil) void el.play().catch(() => {});
    },
    skip() {
      if (!playing || TRACKS.length < 2) return;
      const t = ctx.currentTime;
      const other = 1 - current;
      crossUntil = t + 1.1;
      start(other, next, t, 0.8);
      fadeOut(decks[current], t, 0.8);
      current = other;
    },
    now() {
      const d = decks[current];
      return playing && d && d.track >= 0 ? TRACKS[d.track].name : null;
    },
    playing() {
      const d = decks[current];
      return playing && !!d && d.track >= 0 && !d.el.paused;
    },
    suspend(on) {
      suspended = on;
      for (const d of decks) {
        if (d.track < 0) continue;
        if (on) d.el.pause();
        else void d.el.play().catch(() => {});
      }
    },
  };
}
