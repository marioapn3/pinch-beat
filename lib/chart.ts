// Turns "musical moments" (candidates) into a playable beatmap, for both built-in and imported songs.
export type Candidate = { time: number; strength: number; pitch: number; dur: number };
export type Note = { time: number; lane: number; dur: number };

// Difficulty changes note density and travel speed; judgment stays equally forgiving.
const JUDGMENT_RULES = { windows: [0.18, 0.3, 0.42], damage: 5 } as const;

// nps = notes per second aimed for; gap = minimum seconds between notes; windows = PERFECT, GREAT, GOOD
export const DIFFICULTIES = {
  Easy: { nps: 0.7, gap: 0.9, sameGap: 1.2, maxStep: 1, scroll: 1, ...JUDGMENT_RULES },
  Normal: { nps: 1.2, gap: 0.45, sameGap: 0.8, maxStep: 2, scroll: 1, ...JUDGMENT_RULES },
  Hard: { nps: 2.8, gap: 0.2, sameGap: 0.4, maxStep: 3, scroll: 1.4, ...JUDGMENT_RULES },
  Expert: { nps: 4, gap: 0.14, sameGap: 0.3, maxStep: 3, scroll: 1.85, ...JUDGMENT_RULES },
  Hell: { nps: 6, gap: 0.09, sameGap: 0.22, maxStep: 3, scroll: 2.5, ...JUDGMENT_RULES },
} as const;
export type Difficulty = keyof typeof DIFFICULTIES;
export const LEVELS = Object.keys(DIFFICULTIES) as Difficulty[];

export function buildChart(candidates: Candidate[], difficulty: Difficulty): Note[] {
  const d = DIFFICULTIES[difficulty];
  if (!candidates.length) return [];
  const times = candidates.map((c) => c.time);
  const target = Math.ceil(d.nps * (Math.max(...times) - Math.min(...times) + 1));
  const kept: Candidate[] = [];
  // strongest moments claim their spot first
  for (const c of [...candidates].sort((a, b) => b.strength - a.strength || a.time - b.time)) {
    if (kept.length >= target) break;
    if (kept.every((k) => Math.abs(k.time - c.time) >= d.gap - 1e-6)) kept.push(c);
  }
  kept.sort((a, b) => a.time - b.time);

  const notes: Note[] = [];
  let free = -Infinity; // earliest time the next note may start
  let pitch = 0;
  let dir = 1;
  for (const c of kept) {
    if (c.time < free - 1e-6) continue;
    const prev = notes.at(-1);
    let lane = 1;
    if (prev) {
      // follow the melody's contour, bouncing off the outer lanes
      dir = Math.sign(c.pitch - pitch) || dir;
      const same = c.pitch === pitch && c.time - prev.time >= d.sameGap;
      lane = same ? prev.lane : prev.lane + dir * Math.min(d.maxStep, 1 + Math.floor(Math.abs(c.pitch - pitch) / 5));
      if (lane < 0) [lane, dir] = [-lane, 1];
      if (lane > 3) [lane, dir] = [6 - lane, -1];
      // one finger cannot re-pinch that fast: move to a neighbour
      if (lane === prev.lane && c.time - prev.time < d.sameGap) lane = lane === 3 ? 2 : lane + 1;
    }
    pitch = c.pitch;
    // Shorter holds leave room for the faster runs of notes at higher levels.
    const holdCap = difficulty === "Hell" ? 0.4 : difficulty === "Expert" ? 0.8 : difficulty === "Hard" ? 1.2 : 1.6;
    const dur = c.dur >= 0.8 ? +Math.min(c.dur, holdCap).toFixed(3) : 0;
    free = c.time + dur + d.gap;
    notes.push({ time: c.time, lane, dur });
  }
  return notes;
}

/** Onset detection for imported audio. shortcut: loudness jumps only, no beat grid; add a tap editor if charts feel off. */
export function analyze(pcm: Float32Array, rate: number): { candidates: Candidate[]; bpm: number } {
  const HOP = 512;
  const step = HOP / rate;
  const energy: number[] = [];
  const bright: number[] = [];
  for (let i = 0; i + HOP <= pcm.length; i += HOP) {
    let sum = 0;
    let cross = 0;
    for (let j = i; j < i + HOP; j++) {
      sum += pcm[j] * pcm[j];
      if (j > i && pcm[j] >= 0 !== pcm[j - 1] >= 0) cross++;
    }
    energy.push(Math.log1p(100 * Math.sqrt(sum / HOP)));
    bright.push(cross);
  }
  const flux = energy.map((e, i) => Math.max(0, e - (energy[i - 1] ?? e)));
  const win = Math.round(1 / step);
  const candidates: Candidate[] = [];
  flux.forEach((f, i) => {
    const near = flux.slice(Math.max(0, i - win), i + win);
    const mean = near.reduce((a, b) => a + b, 0) / near.length;
    if (f > 0.05 && f > mean * 1.5 && f === Math.max(...flux.slice(Math.max(0, i - 3), i + 4)))
      candidates.push({ time: +(i * step).toFixed(3), strength: f, pitch: bright[i], dur: 0 });
  });

  // tempo: the lag between 70 and 180 BPM where the onset curve best matches itself
  let bpm = 0;
  let best = 0;
  for (let lag = Math.round(60 / 180 / step); lag <= Math.round(60 / 70 / step); lag++) {
    let score = 0;
    for (let i = lag; i < flux.length; i++) score += flux[i] * flux[i - lag];
    if (score > best) [best, bpm] = [score, Math.round(60 / (lag * step))];
  }
  return { candidates, bpm };
}
