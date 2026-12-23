// Built-in songs are original compositions described as data. Audio and beatmaps come from the same events,
// so they cannot drift. To add a song: append to SONGS and put a cover in public/art/.
import type { Candidate } from "./chart.ts";

export type Voice = "kick" | "snare" | "hat" | "bass" | "lead" | "pad";
export type Sound = { time: number; voice: Voice; midi: number; dur: number };

export type Track = {
  bpm: number;
  bars: number;
  roots: number[]; // chord root per bar, repeating
  minor: boolean[];
  motifs: [step: number, degree: number, len: number][][]; // lead, one list per bar (16 steps)
  kick: number[];
  snare: number[];
  hat: number[];
  wave: OscillatorType;
};

export type Song = {
  id: string;
  title: string;
  artist: string;
  genre: string;
  art: string;
  track?: Track; // synthesised
  url?: string; // or an audio file
  bpm?: number;
  duration?: number;
};

export const SONGS: (Song & { track: Track })[] = [
  {
    id: "neon-drift", title: "Neon Drift", artist: "Pinch Beat Original", genre: "Synthwave", art: "/art/neon-drift.svg",
    track: {
      bpm: 96, bars: 28, roots: [57, 53, 48, 55], minor: [true, false, false, false], wave: "sawtooth",
      motifs: [
        [[0, 0, 4], [4, 2, 4], [8, 4, 8]],
        [[0, 4, 3], [3, 2, 3], [6, 0, 2], [8, 1, 4], [12, 2, 4]],
        [[0, 7, 6], [6, 4, 2], [8, 2, 2], [10, 4, 2], [12, 5, 4]],
        [[0, 4, 2], [2, 5, 2], [4, 4, 4], [8, 2, 8]],
      ],
      kick: [0, 8], snare: [4, 12], hat: [2, 6, 10, 14],
    },
  },
  {
    id: "glass-circuit", title: "Glass Circuit", artist: "Pinch Beat Original", genre: "Electro", art: "/art/glass-circuit.svg",
    track: {
      bpm: 122, bars: 36, roots: [52, 48, 55, 50], minor: [true, false, false, false], wave: "square",
      motifs: [
        [[0, 0, 2], [3, 0, 2], [6, 2, 2], [8, 4, 4], [12, 3, 2], [14, 2, 2]],
        [[0, 4, 6], [8, 7, 2], [10, 4, 2], [12, 2, 4]],
        [[0, 2, 2], [2, 4, 2], [4, 7, 2], [6, 4, 2], [8, 9, 4], [12, 7, 4]],
        [[0, 7, 3], [3, 4, 3], [6, 2, 2], [8, 0, 8]],
      ],
      kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14],
    },
  },
  {
    id: "pixel-overdrive", title: "Pixel Overdrive", artist: "Pinch Beat Original", genre: "Chiptune", art: "/art/pixel-overdrive.svg",
    track: {
      bpm: 144, bars: 44, roots: [50, 58, 53, 48], minor: [true, false, false, false], wave: "square",
      motifs: [
        [[0, 0, 2], [2, 2, 2], [4, 4, 2], [6, 7, 2], [8, 4, 4], [12, 7, 4]],
        [[0, 9, 2], [4, 7, 2], [6, 4, 2], [8, 2, 2], [10, 4, 2], [12, 0, 4]],
        [[0, 7, 8], [8, 4, 2], [10, 5, 2], [12, 7, 2], [14, 9, 2]],
        [[0, 11, 2], [2, 9, 2], [4, 7, 2], [6, 4, 2], [8, 2, 6]],
      ],
      kick: [0, 6, 8], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14],
    },
  },
];

// very short loop behind the menus
export const MENU_TRACK: Track = {
  bpm: 84, bars: 8, roots: [57, 53, 48, 55], minor: [true, false, false, false], wave: "triangle",
  motifs: [[[0, 4, 8], [8, 2, 8]], [[0, 0, 6], [6, 2, 2], [8, 4, 8]]], kick: [0, 8], snare: [], hat: [4, 12],
};

export const trackLength = (t: Track) => (t.bars * 16 * 60) / t.bpm / 4 + 1.5;

export function compose(t: Track): Sound[] {
  const step = 60 / t.bpm / 4;
  const out: Sound[] = [];
  const add = (bar: number, s: number, voice: Voice, midi: number, len: number) =>
    out.push({ time: (bar * 16 + s) * step, voice, midi, dur: len * step });
  for (let bar = 0; bar < t.bars; bar++) {
    const root = t.roots[bar % t.roots.length];
    const scale = t.minor[bar % t.minor.length] ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
    const tone = (d: number) => root + 12 + scale[d % 5] + 12 * Math.floor(d / 5);
    const intro = bar < 2;
    for (const s of t.kick) add(bar, s, "kick", 36, 2);
    if (!intro) for (const s of t.snare) add(bar, s, "snare", 50, 2);
    for (const s of t.hat) add(bar, s, "hat", 80, 1);
    for (let s = 0; s < 16; s += intro ? 8 : 4) add(bar, s, "bass", root - 12, intro ? 7 : 3);
    for (const n of [0, 2, 3]) add(bar, 0, "pad", tone(n), 15);
    if (!intro || bar === 1)
      for (const [s, d, len] of t.motifs[bar % t.motifs.length]) add(bar, s, "lead", tone(d), len);
  }
  return out;
}

export function candidatesOf(t: Track): Candidate[] {
  const step = 60 / t.bpm / 4;
  return compose(t)
    .filter((s) => s.voice !== "pad" && s.voice !== "bass" && s.time >= 2 * 16 * step)
    .map((s) => {
      const pos = Math.round(s.time / step) % 16;
      const metric = pos === 0 ? 4 : pos === 8 ? 3 : pos % 4 === 0 ? 2 : pos % 2 === 0 ? 1 : 0;
      const lead = s.voice === "lead";
      return { time: +s.time.toFixed(3), strength: metric + (lead ? 2.5 : s.voice === "hat" ? -1 : 0), pitch: lead ? s.midi : 40 + pos, dur: lead ? s.dur : 0 };
    });
}
